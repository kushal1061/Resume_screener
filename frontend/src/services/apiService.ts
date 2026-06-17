export interface Dimension {
  name: string;
  label: string;
  weight: 'critical' | 'high' | 'medium' | 'low';
  description: string;
  what_good_looks_like: string;
  what_poor_looks_like: string;
  source_phrases: string[];
  inference_note?: string;
}

export interface Meta {
  role_title: string;
  seniority_level: string;
  domain: string;
  generated_at: string;
  dimension_count: number;
}

export interface RankingDimensionResponse {
  meta: Meta;
  dimensions: Dimension[];
}

export interface EvaluatedDimension {
  name: string;
  label: string;
  weight: string;
  score: number;
  max_score: number;
  evidence_found: string;
  evidence_absent: string;
  comment: string;
}

export interface Highlights {
  strengths: string[];
  gaps_or_concerns: string[];
  probe_questions: string[];
}

export interface CVScore {
  candidate_id: string;
  evaluation_date: string;
  role_title: string;
  dimensions: EvaluatedDimension[];
  weighted_signal: number;
  weighted_signal_max: number;
  highlights: Highlights;
  key_summary: string;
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
