
from collections import defaultdict, deque

from langchain_core.messages import AIMessage, HumanMessage

MAX_TURNS = 5

_store = defaultdict(lambda: deque(maxlen=MAX_TURNS * 2))


def get_history(user_id, conversation_id) -> list:
    return list(_store.get((user_id, conversation_id), []))


def save_turn(user_id, conversation_id, question, answer) -> None:
    _store[(user_id, conversation_id)].extend(
        [HumanMessage(content=question), AIMessage(content=answer)]
    )


def clear_history(user_id, conversation_id) -> None:
    _store.pop((user_id, conversation_id), None)