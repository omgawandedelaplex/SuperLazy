from dotenv import load_dotenv
from langchain_groq import ChatGroq

load_dotenv()

llm = ChatGroq(model="openai/gpt-oss-120b", temperature=0, max_tokens=1000)

article = """
Sleep is when the brain consolidates memories. Studies show that people who
sleep 7-9 hours remember more of what they learned the day before. Caffeine
late in the day can reduce deep sleep, even if you fall asleep easily.
A consistent bedtime matters more than total hours for many people.
"""

messages = [
    ("system", "You are a summarizer for a personal knowledge app. "
               "Summarize the text the user gives you in exactly 2 sentences. "
               "Use only information from the text."),
    ("human", article),
]

response = llm.invoke(messages)

print(response.content)
print(response.usage_metadata)
print(response.response_metadata["finish_reason"])