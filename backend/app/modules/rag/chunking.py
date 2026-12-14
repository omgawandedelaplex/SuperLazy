from langchain_text_splitters import RecursiveCharacterTextSplitter



def create_chunks(transcript):

    full_text = " ".join(
        segment["text"] for segment in transcript
    )

    splitter = RecursiveCharacterTextSplitter(
        chunk_size=500,
        chunk_overlap=100
    )

    chunks = splitter.split_text(full_text)

    return chunks
