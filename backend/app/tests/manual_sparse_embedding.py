"""Manual sparse-model diagnostic; intentionally excluded from pytest discovery."""

from fastembed import SparseTextEmbedding

sparse_model = SparseTextEmbedding(
    model_name="Qdrant/bm25"
)

document = "LangChain supports hybrid retrieval with Qdrant"

document_vector = list(
    sparse_model.embed([document])
)[0]

print("Document sparse vector:")
print("Indices:", document_vector.indices[:10])
print("Values:", document_vector.values[:10])

query = "How does Qdrant support hybrid retrieval?"

query_vector = list(
    sparse_model.query_embed(query)
)[0]

print("\nQuery sparse vector:")
print("Indices:", query_vector.indices[:10])
print("Values:", query_vector.values[:10])