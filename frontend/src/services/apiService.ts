export interface Dimension {
  name: string;
  weight: number;
  description: string;
}

export interface RankingDimensionResponse {
  dimensions: Dimension[];
}

export interface CVScore {
  score: number;
  reasoning: string;
}

export async function deriveDimensions(jdFile: File): Promise<RankingDimensionResponse> {
  const formData = new FormData();
  formData.append('jd', jdFile);

  const response = await fetch('/api/derive-dimensions', {
    method: 'POST',
    body: formData,
  });

  if (!response.ok) {
    throw new Error('Failed to derive dimensions from backend');
  }

  return response.json();
}

export async function rankCV(scrubbedCVText: string, dimensionsYaml: string): Promise<CVScore> {
  const response = await fetch('/api/rank-cv', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ cv: scrubbedCVText, dimensions: dimensionsYaml }),
  });

  if (!response.ok) {
    throw new Error('Failed to rank CV from backend');
  }

  return response.json();
}
