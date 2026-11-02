-- Custom SQL migration file, put your code below! --
-- pgvector: the "vector" column type and the HNSW index used by KnowledgeChunks (knowledge embeddings)
CREATE EXTENSION IF NOT EXISTS vector;
