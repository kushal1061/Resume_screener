require('dotenv').config();
const express = require('express');
const cors = require('cors');
const multer = require('multer');
const pdfParse = require('pdf-parse');
const { GoogleGenAI } = require('@google/genai');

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

        // Extract text from PDF
        const data = await pdfParse(req.file.buffer);
        const jdText = data.text;

        const prompt = `
You are an expert technical recruiter and HR specialist.
I am providing you with the text of a Job Description.
Extract the key dimensions/skills that a candidate's CV should be ranked on.
Return a JSON array of dimensions. Each dimension must have:
- name: (string) A concise name for the dimension (e.g., "Frontend Development", "Database Knowledge")
- weight: (number) A score out of 100 representing how important this is (all weights don't need to sum to 100, just relative importance)
- description: (string) A short explanation of what to look for
- keywords: (array of strings) Keywords related to this dimension to look out for.

Job Description Text:
${jdText}
        `;

        const response = await ai.models.generateContent({
            model: 'gemini-2.5-flash',
            contents: prompt,
            config: {
                responseMimeType: "application/json",
            }
        });

        const dimensionsData = JSON.parse(response.text);

        res.json({ dimensions: dimensionsData });

    } catch (error) {
        console.error('Error deriving dimensions:', error);
        res.status(500).json({ error: 'Failed to derive dimensions', details: error.message });
    }
});

// Endpoint 2: Rank CV based on Dimensions
app.post('/api/rank-cv', async (req, res) => {
    try {
        const { cv, dimensions } = req.body;
        console.log(cv);
        if (!cv || !dimensions) {
            return res.status(400).json({ error: 'CV text and dimensions are required' });
        }

        const prompt = `
You are an expert technical recruiter. You are evaluating a scrubbed candidate CV against a specific set of ranking dimensions derived from a Job Description.

Dimensions to rank against (in YAML format):
${dimensions}

Candidate CV (Scrubbed Text):
${cv}

Please evaluate the CV based strictly on the provided dimensions and keywords. 
Provide a final evaluation as a JSON object with two fields:
- score: (number) A score between 0 and 100 representing the candidate's fit based on the dimensions.
- reasoning: (string) A brief (2-3 sentences) justification for the score, highlighting matched and missing dimensions.
        `;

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