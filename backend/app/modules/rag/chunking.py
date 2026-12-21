# from langchain_text_splitters import RecursiveCharacterTextSplitter



# def create_chunks(transcript):

#     full_text = " ".join(
#         segment["text"] for segment in transcript
#     )

#     splitter = RecursiveCharacterTextSplitter(
#         chunk_size=500,
#         chunk_overlap=100
#     )

#     chunks = splitter.split_text(full_text)

#     return chunks






from langchain_text_splitters import RecursiveCharacterTextSplitter


def create_chunks(transcript):

    full_text = " ".join(
        segment["text"] for segment in transcript
    )

    splitter = RecursiveCharacterTextSplitter(
        chunk_size=500,
        chunk_overlap=100,
        add_start_index=True
    )

    documents = splitter.create_documents([full_text])

    # Track the character positions of original transcript segments
    segment_positions = []
    current_position = 0

    for segment in transcript:

        text = segment["text"]
        start_time = segment.get("start")

        start = current_position
        end = start + len(text)

        segment_positions.append({
            "start": start,
            "end": end,
            "start_time": start_time,
            "end_time": (
                start_time + segment.get("duration", 0)
                if start_time is not None
                else None
            ),
        })

        current_position = end + 1  # Space between segments

    chunks = []

    for index, document in enumerate(documents):

        chunk_start = document.metadata["start_index"]
        chunk_end = chunk_start + len(document.page_content)

        overlapping_segments = [
            segment
            for segment in segment_positions
            if segment["start"] < chunk_end
            and segment["end"] > chunk_start
        ]

        if not overlapping_segments:
            continue

        chunks.append({
            "text": document.page_content,
            "start_time": overlapping_segments[0]["start_time"],
            "end_time": overlapping_segments[-1]["end_time"],
            "chunk_index": index
        })

    return chunks
