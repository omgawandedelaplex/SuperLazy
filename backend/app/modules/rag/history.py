
from collections import defaultdict, deque

from langchain_core.messages import AIMessage, HumanMessage

MAX_TURNS = 5

_store = defaultdict(lambda: deque(maxlen=MAX_TURNS * 2))


def get_history(user_id, conversation_id, organization_id=None) -> list:
    key = (user_id, organization_id, conversation_id)
    return list(_store.get(key, []))


def save_turn(
    user_id,
    conversation_id,
    question,
    answer,
    organization_id=None,
) -> None:
    key = (user_id, organization_id, conversation_id)

    _store[key].extend([
        HumanMessage(content=question),
        AIMessage(content=answer),
    ])


def clear_history(user_id, conversation_id, organization_id=None) -> None:
    key = (user_id, organization_id, conversation_id)
    _store.pop(key, None)
