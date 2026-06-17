import * as pdfjsLib from 'pdfjs-dist';

// For Vite, we need to set the workerSrc explicitly. 
// We use a URL to point to the worker bundle.
pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
  'pdfjs-dist/build/pdf.worker.mjs',
  import.meta.url
).toString();

export async function extractTextFromPDF(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = async (event) => {
      try {
        const typedarray = new Uint8Array(event.target?.result as ArrayBuffer);
        
        // Load the PDF document
        const loadingTask = pdfjsLib.getDocument({ data: typedarray });
        const pdf = await loadingTask.promise;
        
        let fullText = '';

        // Iterate through each page
        for (let i = 1; i <= pdf.numPages; i++) {
          const page = await pdf.getPage(i);
          const textContent = await page.getTextContent();
          
          // Concatenate all text items on the page
          const pageText = textContent.items
            .filter((item) => 'str' in item)
            .map((item) => (item as { str: string }).str)
            .join(' ');
            
          fullText += pageText + '\n\n';
        }

        resolve(fullText.trim());
      } catch (error) {
        reject(error);
      }
    };

    reader.onerror = (error) => {
      reject(error);
    };

    reader.readAsArrayBuffer(file);
  });
}
