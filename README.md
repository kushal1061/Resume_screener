# Project Setup Guide

This project consists of a React frontend and a Node.js backend that utilizes Python and the Gemini API for processing and evaluating candidate CVs.

## Prerequisites

Before you begin, ensure you have the following installed on your machine:
- [Node.js](https://nodejs.org/) (v16 or higher recommended)
- [Python](https://www.python.org/) (v3.7 or higher recommended)
- [npm](https://www.npmjs.com/) or [yarn](https://yarnpkg.com/)

---

## Backend Setup

The backend is a Node.js application that runs on Express and utilizes a Python script (`redact.py`) to scrub candidate names using the spaCy library.

1. **Navigate to the backend directory:**
   ```bash
   cd backend
   ```

2. **Install Node.js dependencies:**
   ```bash
   npm install
   ```

3. **Install Python dependencies:**
   The backend relies on the `spacy` library and the `en_core_web_sm` model for text redaction. Install them by running:
   ```bash
   pip install spacy
   python -m spacy download en_core_web_sm
   ```

4. **Environment Variables:**
   Create a `.env` file in the `backend` directory (if it doesn't already exist) and add your Gemini API key:
   ```env
   GEMINI_API_KEY=your_gemini_api_key_here
   ```

5. **Start the backend server:**
   ```bash
   node index.js
   ```
   The backend server should now be running on port 5000 (or the port specified in your code).

---

## Frontend Setup

The frontend is built with React, Vite, and TypeScript.

1. **Navigate to the frontend directory:**
   Open a new terminal window and run:
   ```bash
   cd frontend
   ```

2. **Install frontend dependencies:**
   ```bash
   npm install
   ```

3. **Start the development server:**
   ```bash
   npm run dev
   ```
   The frontend will be accessible at the local Vite server URL (usually `http://localhost:5173`).

---

## Troubleshooting

- **Python Spacy Error (`Can't find model 'en_core_web_sm'`)**: Ensure you have successfully run the command `python -m spacy download en_core_web_sm` inside your environment. If you are using a virtual environment, make sure it is activated before downloading the model.
- **Missing Gemini API Key**: If the backend crashes during processing, verify that your `.env` file contains a valid `GEMINI_API_KEY`.
