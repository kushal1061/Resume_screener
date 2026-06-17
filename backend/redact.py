import sys
import spacy

def main():
    # Ensure UTF-8 encoding for stdin/stdout
    sys.stdin.reconfigure(encoding='utf-8')
    sys.stdout.reconfigure(encoding='utf-8')

    try:
        # Load the small English model
        nlp = spacy.load("en_core_web_sm")
    except Exception as e:
        print(f"Error loading spacy model: {e}", file=sys.stderr)
        sys.exit(1)

    text = sys.stdin.read()
    if not text:
        return

    # Process the text with spaCy
    doc = nlp(text)
    
    redacted_text = ""
    last_idx = 0
    
    # Iterate over the detected entities
    for ent in doc.ents:
        # If the entity is a person, replace it
        if ent.label_ == "PERSON":
            redacted_text += text[last_idx:ent.start_char]
            redacted_text += "[REDACTED_NAME]"
            last_idx = ent.end_char
            
    redacted_text += text[last_idx:]
    
    # Print the final redacted text to stdout
    print(redacted_text, end="")

if __name__ == "__main__":
    main()
