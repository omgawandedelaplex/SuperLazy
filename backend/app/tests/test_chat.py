from app.modules.chat.schema import ChatRequest


def test_chat_request_accepts_workspace_fields():
    request = ChatRequest(
        message="Summarize this",
        conversation_id="chat-1",
        organization_id="507f1f77bcf86cd799439011",
    )

    assert request.conversation_id == "chat-1"
    assert request.organization_id == "507f1f77bcf86cd799439011"


def test_chat_request_defaults_to_personal_default_history():
    request = ChatRequest(message="Summarize this")

    assert request.conversation_id == "default"
    assert request.organization_id is None
