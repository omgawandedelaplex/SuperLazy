from fastapi import FastAPI
from app.routers import auth,user,item,chat
from fastapi.middleware.cors import CORSMiddleware



app = FastAPI()
origins = [
    "http://localhost:5173",
]
app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
app.include_router(auth.router)

app.include_router(user.router)
app.include_router(item.router)
app.include_router(chat.router)


@app.get("/health")
def health():
    return {"message":"OK"}

