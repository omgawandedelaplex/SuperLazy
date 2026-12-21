from fastapi import FastAPI
from app.modules.auth import router as auth
from app.modules.users import router as user
from app.modules.items import router as item
from app.modules.chat import router as chat
from fastapi.middleware.cors import CORSMiddleware
from app.modules.organizations.router import router as organization_router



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


app.include_router(organization_router)

@app.get("/health")
def health():
    return {"message":"OK"}

