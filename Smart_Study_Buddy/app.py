
import json
import requests

from flask import Flask, render_template, request, jsonify
from pypdf import PdfReader
from docx import Document

app = Flask(__name__)
app.config["MAX_CONTENT_LENGTH"] = 30 * 1024 * 1024

OLLAMA_URL = "http://localhost:11434/api/generate"
MODEL_NAME = "llama3.2:3b"


def extract_text(file):
    filename = file.filename.lower()

    if filename.endswith(".txt"):
        return file.read().decode("utf-8", errors="replace")

    elif filename.endswith(".pdf"):
        reader = PdfReader(file)
        return "\n".join(
            page.extract_text() or "" for page in reader.pages
        )

    elif filename.endswith(".docx"):
        document = Document(file)
        return "\n".join(
            paragraph.text for paragraph in document.paragraphs
        )

    else:
        raise ValueError("Only PDF, DOCX and TXT files are supported.")


@app.route("/")
def home():
    return render_template("index.html")


@app.route("/generate", methods=["POST"])
def generate():
    try:
        if "file" not in request.files:
            return jsonify({"error": "Please upload a file."}), 400

        file = request.files["file"]

        if not file.filename:
            return jsonify({"error": "No file selected."}), 400

        text = extract_text(file)

        if not text.strip():
            return jsonify({
                "error": "No readable text found. The PDF may be scanned."
            }), 400

        if len(text) > 30000:
            text = text[:30000]

        prompt = f"""
You are Smart Study Buddy, a friendly school learning assistant.

Read the following study material and create learning content
based ONLY on the provided material.

Return valid JSON with these exact keys:

{{
  "title": "Topic title",
  "summary": ["Short key point 1", "Short key point 2"],
  "explanation": "A clear and simple explanation with examples.",
  "flashcards": [
    {{"question": "Question", "answer": "Answer"}}
  ],
  "quiz": [
    {{
      "question": "Multiple choice question",
      "options": ["Option A", "Option B", "Option C", "Option D"],
      "answer": 0,
      "explanation": "Why this answer is correct"
    }}
  ]
}}

Requirements:
- Use simple language suitable for Class 9 students.
- Provide 5 to 8 summary points.
- Provide 5 flashcards.
- Provide 5 multiple-choice quiz questions.
- Each quiz must have exactly 4 options.
- The answer must be the index of the correct option (0, 1, 2 or 3).
- Make sure quiz answers are correct.
- Do not invent facts that are not supported by the source.
- Return JSON only.

STUDY MATERIAL:
{text}
"""

        response = requests.post(
            OLLAMA_URL,
            json={
                "model": MODEL_NAME,
                "prompt": prompt,
                "stream": False,
                "format": "json",
                "options": {
                    "temperature": 0.2
                }
            },
            timeout=300
        )

        response.raise_for_status()

        ai_result = response.json()
        result = json.loads(ai_result["response"])

        required_keys = [
            "title", "summary", "explanation", "flashcards", "quiz"
        ]

        if not all(key in result for key in required_keys):
            raise ValueError("The AI returned incomplete study materials.")

        return jsonify(result)

    except requests.exceptions.ConnectionError:
        return jsonify({
            "error": "Ollama is not running. Please open Ollama and try again."
        }), 503

    except requests.exceptions.Timeout:
        return jsonify({
            "error": "AI took too long to respond. Please try again."
        }), 504

    except requests.exceptions.RequestException as e:
        print("Ollama request error:", str(e))
        return jsonify({
            "error": "Could not communicate with Ollama."
        }), 500

    except Exception as e:
        import traceback
        print("\n========== ERROR DETAILS ==========")
        traceback.print_exc()
        print("===================================")

        return jsonify({
            "error": str(e)
        }), 500


@app.errorhandler(413)
def file_too_large(error):
    return jsonify({
        "error": "File is too large. Maximum size is 30 MB."
    }), 413


if __name__ == "__main__":
    app.run(debug=True)

