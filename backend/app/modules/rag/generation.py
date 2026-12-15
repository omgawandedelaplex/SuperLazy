from langchain_core.messages import SystemMessage, HumanMessage
from langchain_groq import ChatGroq
from app.modules.rag.prompt import build_system_prompt
from app.modules.rag.history import get_history, save_turn
from app.modules.rag.retrieval import search_chunks


llm = ChatGroq(
    model="openai/gpt-oss-120b",
    temperature=0.1
)


def rewrite_question(question, history):

    if not history:
        return question

    messages = [
        SystemMessage(
            content="Rewrite the last question so it makes sense on its own, "
                    "using the chat history. Do not answer it. "
                    "Return only the rewritten question."
        ),
        *history,
        HumanMessage(content=question)
    ]

    try:
        return llm.invoke(messages).content.strip() or question
    except Exception:
        return question


def ask_brain(question, user_id, conversation_id="default"):

    history = get_history(user_id, conversation_id)

    search_query = rewrite_question(question, history)

    results = search_chunks(
        question=search_query,
        user_id=user_id
    )

    if not results:
        return "I couldn't find relevant information in your videos."

    context = "\n\n".join(
        result["text"] for result in results
    )

    messages = [
        SystemMessage(
            content=build_system_prompt(context)
        ),
        *history,
        HumanMessage(content=question)
    ]

    response = llm.invoke(messages)

    save_turn(user_id, conversation_id, question, response.content)

    return response.content