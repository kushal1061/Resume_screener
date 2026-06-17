import { useState } from 'react';
import YAML from 'yaml';
import { deriveDimensions, rankCV } from './services/apiService';
import { extractTextFromPDF } from './services/pdfExtractor';
import { removePII } from './services/piiRemover';

interface CVState {
  id: string;
  file: File;
  status: 'pending' | 'extracting' | 'scrubbing' | 'ranking' | 'done' | 'error';
  evaluationResult?: import('./services/apiService').CVScore;
  errorMessage?: string;
}

function App() {
  const [jdFile, setJdFile] = useState<File | null>(null);
  const [isDeriving, setIsDeriving] = useState(false);
  const [dimensionsYaml, setDimensionsYaml] = useState<string>('');
  const [cvs, setCvs] = useState<CVState[]>([]);

  const handleJdFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = event.target.files;
    if (files && files.length > 0) {
      setJdFile(files[0]);
    }
  };

  const handleDeriveDimensions = async () => {
    if (!jdFile) return;
    setIsDeriving(true);
    try {
      const response = await deriveDimensions(jdFile);
      setDimensionsYaml(YAML.stringify(response));
    } catch (error) {
      console.error(error);
      alert('Failed to derive dimensions. Check if backend is running.');
    } finally {
      setIsDeriving(false);
    }
  };

  const handleDownloadYaml = () => {
    if (!dimensionsYaml) return;
    const blob = new Blob([dimensionsYaml], { type: 'text/yaml' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'ranking_dimensions.yaml';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = event.target.files;
    if (!files || files.length === 0) return;

    const newCvs: CVState[] = Array.from(files).map((file) => ({
      id: Math.random().toString(36).substring(7),
      file,
      status: 'pending',
    }));

    setCvs((prev) => [...prev, ...newCvs]);

    for (const cv of newCvs) {
      processCV(cv.id, cv.file);
    }
    
    // reset input
    if (event.target) {
      event.target.value = '';
    }
  };

  const processCV = async (id: string, file: File) => {
    const updateStatus = (updates: Partial<CVState>) => {
      setCvs((prev) =>
        prev.map((c) => (c.id === id ? { ...c, ...updates } : c))
      );
    };

    try {
      updateStatus({ status: 'extracting' });
      let text = '';
      if (file.type === 'application/pdf') {
        text = await extractTextFromPDF(file);
      } else {
        // Fallback for simple text files
        text = await file.text();
      }

      updateStatus({ status: 'scrubbing' });
      const scrubbedText = removePII(text);
      
      console.log(`Scrubbed text for ${file.name}:`, scrubbedText.substring(0, 500) + '...'); // For debugging

      updateStatus({ status: 'ranking' });
      const result = await rankCV(scrubbedText, dimensionsYaml);

      updateStatus({
        status: 'done',
        evaluationResult: result,
      });
    } catch (error: unknown) {
      const err = error instanceof Error ? error : new Error(String(error));
      console.error(`Error processing ${file.name}:`, err);
      updateStatus({ status: 'error', errorMessage: err.message });
    }
  };

  return (
    <div className="container">
      <header>
        <h1>Resume Screening Tool</h1>
      </header>

      <main>
        <div className="card">
          <h2>1. Job Description</h2>
          <div className="file-upload">
            <span>{jdFile ? jdFile.name : 'Drag & drop or click to upload JD PDF'}</span>
            <input
              type="file"
              accept="application/pdf,.txt"
              onChange={handleJdFileUpload}
            />
          </div>
          <button
            className="primary"
            onClick={handleDeriveDimensions}
            disabled={isDeriving || !jdFile}
            style={{ marginTop: '1rem' }}
          >
            {isDeriving ? 'Deriving...' : 'Derive Dimensions'}
          </button>
        </div>

        {dimensionsYaml && (
          <div className="card">
            <h2>2. Ranking Dimensions</h2>
            <pre className="code-block">{dimensionsYaml}</pre>
            <div className="actions">
              <button onClick={handleDownloadYaml}>Download YAML</button>
            </div>
          </div>
        )}

        {dimensionsYaml && (
          <div className="card">
            <h2>3. Upload Resumes (PDF)</h2>
            <div className="file-upload">
              <span>Drag & drop or click to upload PDF Resumes</span>
              <input
                type="file"
                accept="application/pdf,.txt"
                multiple
                onChange={handleFileUpload}
              />
            </div>
          </div>
        )}

        {cvs.length > 0 && (
          <div className="card">
            <h2>Screening Results</h2>
            <div className="cv-list">
              {cvs.map((cv) => (
                <div key={cv.id} className="cv-item">
                  <div className="cv-item-info">
                    <span className="cv-name">{cv.file.name}</span>
                    <span className="cv-status">
                      {cv.status === 'error' ? (
                        <span style={{ color: 'red' }}>Error: {cv.errorMessage}</span>
                      ) : (
                        <span>Status: {cv.status}</span>
                      )}
                    </span>
                    {cv.status === 'done' && cv.evaluationResult && (
                      <div className="cv-reasoning" style={{ marginTop: '1rem', padding: '1rem', backgroundColor: '#f9fafb', borderRadius: '4px', fontSize: '0.9rem' }}>
                        <p style={{ fontWeight: 'bold', marginBottom: '0.5rem' }}>Summary:</p>
                        <p style={{ marginBottom: '1rem' }}>{cv.evaluationResult.key_summary}</p>
                        
                        <div style={{ display: 'flex', gap: '2rem', flexWrap: 'wrap' }}>
                          <div style={{ flex: 1, minWidth: '200px' }}>
                            <p style={{ fontWeight: 'bold', color: '#166534', marginBottom: '0.5rem' }}>Strengths</p>
                            <ul style={{ paddingLeft: '1.2rem', margin: 0, color: '#14532d' }}>
                              {cv.evaluationResult.highlights.strengths.map((s, i) => <li key={i}>{s}</li>)}
                            </ul>
                          </div>
                          
                          <div style={{ flex: 1, minWidth: '200px' }}>
                            <p style={{ fontWeight: 'bold', color: '#991b1b', marginBottom: '0.5rem' }}>Gaps & Concerns</p>
                            <ul style={{ paddingLeft: '1.2rem', margin: 0, color: '#7f1d1d' }}>
                              {cv.evaluationResult.highlights.gaps_or_concerns.map((g, i) => <li key={i}>{g}</li>)}
                            </ul>
                          </div>
                        </div>

                        <div style={{ marginTop: '1rem' }}>
                          <p style={{ fontWeight: 'bold', marginBottom: '0.5rem' }}>Dimensions</p>
                          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: '0.5rem' }}>
                            {cv.evaluationResult.dimensions.map((dim, i) => (
                              <div key={i} style={{ border: '1px solid #e5e7eb', padding: '0.5rem', borderRadius: '4px', fontSize: '0.8rem' }}>
                                <div style={{ fontWeight: 'bold', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={dim.label}>{dim.label}</div>
                                <div>Score: {dim.score} / {dim.max_score} ({dim.weight})</div>
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                  {cv.status === 'done' && cv.evaluationResult !== undefined && (
                    <div className="cv-score" style={{ alignSelf: 'flex-start', padding: '0.5rem 1rem', backgroundColor: '#e0e7ff', color: '#3730a3', borderRadius: '4px', fontWeight: 'bold' }}>
                      {cv.evaluationResult.weighted_signal_max > 0 
                        ? Math.round((cv.evaluationResult.weighted_signal / cv.evaluationResult.weighted_signal_max) * 100) 
                        : 0} / 100
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

export default App;
