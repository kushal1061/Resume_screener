require('dotenv').config();
const express = require('express');
const cors = require('cors');
const multer = require('multer');
const pdfParse = require('pdf-parse');
const nlp = require('compromise');
const { GoogleGenAI } = require('@google/genai');
const { spawn } = require('child_process');

function redactWithSpacy(text) {
    return new Promise((resolve, reject) => {
        // Spawn the python process
        const pythonProcess = spawn('python', ['redact.py']);
        let stdoutData = '';
        let stderrData = '';

        pythonProcess.stdout.on('data', (data) => {
            stdoutData += data.toString();
        });

        pythonProcess.stderr.on('data', (data) => {
            stderrData += data.toString();
        });

        pythonProcess.on('close', (code) => {
            if (code !== 0) {
                console.error("Python Spacy Error:", stderrData);
                // Fallback to original text if python fails
                resolve(text);
            } else {
                resolve(stdoutData);
            }
        });

        pythonProcess.stdin.write(text);
        pythonProcess.stdin.end();
    });
}

const app = express();
const port = process.env.PORT || 5000;

// Initialize Gemini Client
const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

app.use(cors());
app.use(express.json());

// Set up multer for memory storage
const upload = multer({ storage: multer.memoryStorage() });

// Endpoint 1: Derive Dimensions from JD (PDF)
app.post('/api/derive-dimensions', upload.single('jd'), async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({ error: 'No JD PDF file uploaded' });
        }

        // Extract text from PDF or text file
        let jdText = '';
        if (req.file.mimetype === 'application/pdf') {
            const data = await pdfParse(req.file.buffer);
            jdText = data.text;
        } else {
            jdText = req.file.buffer.toString('utf8');
        }
        console.log("sending");
const prompt = `You are a structured job analysis assistant. Your only task is to read a job description (JD) and produce a machine-readable ranking file in JSON format.

## Instructions

1. Read the JD carefully and identify ALL evaluation dimensions that matter for this role. Do NOT use generic or hardcoded dimensions — derive every dimension from the text itself.

2. For each dimension extract:
   - name: short identifier (snake_case)
   - label: human-readable label
   - description: what this dimension actually measures, in plain English a non-technical HR coordinator can understand
   - what_good_looks_like: concrete signals to look for in a CV that would score well here
   - what_poor_looks_like: concrete red flags or absence of evidence
   - weight: one of [critical | high | medium | low] — infer from how prominently the JD emphasises the dimension; if the JD calls something "essential" or "must-have", mark critical; if listed under "nice to have", mark low
   - source_phrases: 1–3 verbatim phrases from the JD that led you to include this dimension
   - inference_note: optional — include only if the JD is ambiguous on this point

3. Also output a top-level "meta" block:
   - role_title: as stated in the JD
   - seniority_level: inferred (e.g. junior, mid, senior, lead, principal)
   - domain: the field or industry
   - generated_at: today's date (ISO 8601)
   - dimension_count: total number of dimensions

4. Output ONLY valid JSON matching the schema below. No prose, no markdown fences, no commentary before or after.

5. Order dimensions from most critical to least; within each weight band, order alphabetically.

6. If the JD is ambiguous on a dimension, make a reasonable inference and record it in inference_note.

## JSON schema

{
  "meta": {
    "role_title": "",
    "seniority_level": "",
    "domain": "",
    "generated_at": "",
    "dimension_count": 0
  },
  "dimensions": [
    {
      "name": "",
      "label": "",
      "weight": "",
      "description": "",
      "what_good_looks_like": "",
      "what_poor_looks_like": "",
      "source_phrases": [""],
      "inference_note": ""
    }
  ]
}

Job Description:
${jdText}`;
        const response = await ai.models.generateContent({
            model: 'gemini-2.5-flash',
            contents: prompt,
            config: {
                responseMimeType: "application/json",
            }
        });

        const dimensionsData = JSON.parse(response.text);

        res.json(dimensionsData);

    } catch (error) {
        console.error('Error deriving dimensions:', error);
        res.status(500).json({ error: 'Failed to derive dimensions', details: error.message });
    }
});

// Endpoint 2: Rank CV based on Dimensions
app.post('/api/rank-cv', async (req, res) => {
    try {
        const { cv, dimensions } = req.body;
        if (!cv || !dimensions) {
            return res.status(400).json({ error: 'CV text and dimensions are required' });
        }

        // Redact candidate names from the CV text using Python and spaCy
        const redactedCv = await redactWithSpacy(cv);
        console.log("redacted cv", redactedCv);
       const prompt = `You are a structured CV evaluation assistant. Evaluate the anonymised CV below strictly against the dimensions provided. Produce a structured JSON result.

## Rules

- Do NOT invent dimensions. Only score dimensions present in the ranking file.
- Do NOT attempt to re-identify the candidate. Use candidate_id as the sole identifier.
- Base every score on explicit evidence in the CV. If evidence is absent, say so — do not infer favourably.
- Write all human-readable text in plain English for an HR coordinator who may not understand the technical domain.
- Scoring scale per dimension: 0–4
    0 = no evidence at all
    1 = weak or tangential evidence
    2 = some relevant experience but limited depth or recency
    3 = solid, clear evidence — meets expectations for this role
    4 = strong evidence that exceeds expectations
- Do NOT produce a single total score. Output per-dimension scores only.
- Compute weighted_signal using multipliers: critical=4, high=3, medium=2, low=1. Show raw per-dimension scores prominently.
- Output ONLY valid JSON. No prose, no markdown, no commentary outside the JSON.

## Output schema

{
  "candidate_id": "",
  "evaluation_date": "",
  "role_title": "",
  "dimensions": [
    {
      "name": "",
      "label": "",
      "weight": "",
      "score": 0,
      "max_score": 4,
      "evidence_found": "",
      "evidence_absent": "",
      "comment": ""
    }
  ],
  "weighted_signal": 0.0,
  "weighted_signal_max": 0.0,
  "highlights": {
    "strengths": [""],
    "gaps_or_concerns": [""],
    "probe_questions": [""]
  },
  "key_summary": ""
}

## Field guidance

evidence_found: describe the specific CV content that justifies the score. Be brief.
evidence_absent: note what you expected but did not find. Write "n/a" if fully evidenced.
comment: 1–2 sentences plain English for the reviewer.
strengths: 2–4 bullets on where this candidate stands out relative to the JD.
gaps_or_concerns: 2–4 bullets on risks, missing experience, or poor fit signals.
probe_questions: 2–4 specific interview questions targeting the gaps or ambiguities you found.
key_summary: 3–5 sentences. A crisp, honest, non-technical summary of fit. Written like a senior recruiter's gut-check note.

## Ranking dimensions (from JD)
make the total score out of 100
${JSON.stringify(dimensions, null, 2)}

## Anonymised CV

${redactedCv}`;

        const response = await ai.models.generateContent({
            model: 'gemini-2.5-flash',
            contents: prompt,
            config: {
                responseMimeType: "application/json",
            }
        });

        const rankingData = JSON.parse(response.text);
        res.json(rankingData);

    } catch (error) {
        console.error('Error ranking CV:', error);
        res.status(500).json({ error: 'Failed to rank CV', details: error.message });
    }
});

app.listen(port, () => {
    console.log(`Backend server running on port ${port}`);
});