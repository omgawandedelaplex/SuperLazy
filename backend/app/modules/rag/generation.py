
import re

from bson import ObjectId
from langchain_core.messages import SystemMessage, HumanMessage
from langchain_groq import ChatGroq

from app.modules.rag.prompt import build_system_prompt
from app.modules.rag.history import get_history, save_turn
from app.modules.rag.retrieval import search_chunks
from app.db.mongodb import items_collection


llm = ChatGroq(
    model="openai/gpt-oss-120b",
    temperature=0.1
)


def rewrite_question(question, history):

    if not history:
        return question

    messages = [
        SystemMessage(
            content=(
                "Rewrite the last question so it makes sense on its own, "
                "using the chat history. Do not answer it. "
                "Return only the rewritten question."
            )
        ),
        *history,
        HumanMessage(content=question),
    ]

    try:
        return llm.invoke(messages).content.strip() or question
    except Exception:
        return question


def format_timestamp(seconds):

    if seconds is None:
        return None

    seconds = int(seconds)

    minutes, seconds = divmod(seconds, 60)
    hours, minutes = divmod(minutes, 60)

    if hours:
        return f"{hours:02}:{minutes:02}:{seconds:02}"

    return f"{minutes:02}:{seconds:02}"


def build_context(results):

    context_parts = []
    source_map = {}

    for index, result in enumerate(results, start=1):

        source_id = f"S{index}"

        source_map[source_id] = result

        content_type = result.get("content_type", "unknown")

        # PDF source information
        if content_type == "pdf":

            source_location = (
                f"Page number: {result.get('page_number')}"
            )

        # Video source information
        elif content_type in ("video", "youtube"):

            start_time = result.get("start_time")
            end_time = result.get("end_time")

            source_location = (
                f"Start timestamp: {format_timestamp(start_time)}\n"
                f"End timestamp: {format_timestamp(end_time)}"
            )

        else:
            source_location = "Source location unavailable"

        context_parts.append(
            f"""
[{source_id}]
Content type: {content_type}
{source_location}

Content:
{result["text"]}
"""
        )

    return "\n\n".join(context_parts), source_map


def build_citations(answer, source_map, user_id):

    # Preserve citation order and remove duplicates
    used_source_ids = list(
        dict.fromkeys(re.findall(r"\[S(\d+)\]", answer))
    )

    citations = []

    try:
        mongo_user_id = (
            user_id
            if isinstance(user_id, ObjectId)
            else ObjectId(str(user_id))
        )
    except Exception:
        return citations

    for source_number in used_source_ids:

        source_id = f"S{source_number}"

        source = source_map.get(source_id)

        if not source:
            continue

        try:
            item_id = ObjectId(str(source["item_id"]))
        except Exception:
            continue

        # Verify that the source belongs to the current user
        item = items_collection.find_one(
            {
                "_id": item_id,
                "user_id": mongo_user_id
            },
            {
                "title": 1,
                "type": 1
            }
        )

        if not item:
            continue

        citations.append(
            {
                "source_id": source_id,
                "item_id": str(item["_id"]),
                "title": item.get("title", "Untitled"),
                "content_type": source.get(
                    "content_type",
                    item.get("type")
                ),
                "page_number": source.get("page_number"),
                "timestamp": source.get("start_time"),
            }
        )

    return citations


def ask_brain(question, user_id, conversation_id="default"):

    # 1. Get previous conversation history
    history = get_history(user_id, conversation_id)

    # 2. Rewrite follow-up question
    search_query = rewrite_question(question, history)

    # 3. Retrieve relevant chunks from Qdrant
    results = search_chunks(
        question=search_query,
        user_id=user_id
    )

    if not results:

        answer = (
            "I couldn't find relevant information "
            "in your saved content."
        )

        save_turn(
            user_id,
            conversation_id,
            question,
            answer
        )

        return {
            "answer": answer,
            "citations": []
        }

    # 4. Build context and source references
    context, source_map = build_context(results)

    # 5. Generate answer using retrieved context
    messages = [
        SystemMessage(content=build_system_prompt(context)),
        *history,
        HumanMessage(content=question),
    ]

    response = llm.invoke(messages)

    answer = response.content

    # 6. Resolve citations using trusted MongoDB metadata
    citations = build_citations(
        answer=answer,
        source_map=source_map,
        user_id=user_id
    )

    # 7. Save conversation
    save_turn(
        user_id,
        conversation_id,
        question,
        answer
    )

    return {
        "answer": answer,
        "citations": citations
    }
