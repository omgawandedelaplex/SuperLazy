from langchain_core.messages import SystemMessage, HumanMessage
from langchain_groq import ChatGroq

from app.modules.rag.retrieval import search_chunks


llm = ChatGroq(
    model="openai/gpt-oss-120b",
    temperature=0.1
)


def ask_brain(question, user_id):

    results = search_chunks(
        question=question,
        user_id=user_id
    )

    if not results:
        return "I couldn't find relevant information in your videos."

    
    context = "\n\n".join(
        result["text"] for result in results
    )

    
    messages = [
        SystemMessage(
            content=f"""
            You are a helpful assistant.

            Answer the user's question using only the
            information provided in the context.

            If the answer is not available in the context,
            say that you don't have enough information.

            Context:
            {context}
            """
        ),
        HumanMessage(content=question)
    ]

    response = llm.invoke(messages)

    return response.content