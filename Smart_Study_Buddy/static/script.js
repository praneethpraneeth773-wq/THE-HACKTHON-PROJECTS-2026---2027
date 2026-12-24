
let currentQuiz = [];
let quizCompleted = false;

// Upload and generate study materials
async function generateStudy() {
    const fileInput = document.getElementById("fileInput");
    const status = document.getElementById("status");
    const button = document.getElementById("generateBtn");

    if (!fileInput.files.length) {
        status.textContent = "⚠️ Please select a file first.";
        return;
    }

    const file = fileInput.files[0];
    const allowed = [".pdf", ".docx", ".txt"];
    const extension = "." + file.name.split(".").pop().toLowerCase();

    if (!allowed.includes(extension)) {
        status.textContent = "Please upload PDF, DOCX or TXT.";
        return;
    }

    const formData = new FormData();
    formData.append("file", file);

    button.disabled = true;
    button.textContent = "Generating...";
    status.textContent = "⏳ AI is reading your study material. Please wait.";

    document.getElementById("results").hidden = true;

    try {
        const response = await fetch("/generate", {
            method: "POST",
            body: formData
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || "Generation failed.");
        }

        displayResults(data);

        status.textContent = "✅ Your study materials are ready!";
        document.getElementById("results").hidden = false;

        document.getElementById("results").scrollIntoView({
            behavior: "smooth"
        });

    } catch (error) {
        status.textContent = "❌ " + error.message;
    } finally {
        button.disabled = false;
        button.textContent = "✨ Generate Study Materials";
    }
}


// Display AI-generated learning content
function displayResults(data) {
    document.getElementById("topicTitle").textContent =
        "📚 " + data.title;

    // Summary
    const summary = document.getElementById("summary");
    summary.replaceChildren();

    data.summary.forEach(point => {
        const li = document.createElement("li");
        li.textContent = point;
        summary.appendChild(li);
    });

    // Explanation
    document.getElementById("explanation").textContent =
        data.explanation;

    // Flashcards
    const flashcards = document.getElementById("flashcards");
    flashcards.replaceChildren();

    data.flashcards.forEach((card, index) => {
        const box = document.createElement("div");
        box.className = "flashcard";

        const question = document.createElement("h4");
        question.textContent = "❓ " + card.question;

        const answer = document.createElement("p");
        answer.textContent = card.answer;
        answer.hidden = true;

        const reveal = document.createElement("button");
        reveal.textContent = "Show Answer";

        reveal.addEventListener("click", () => {
            answer.hidden = !answer.hidden;
            reveal.textContent = answer.hidden
                ? "Show Answer"
                : "Hide Answer";
        });

        box.append(question, answer, reveal);
        flashcards.appendChild(box);
    });

    // Quiz
    currentQuiz = data.quiz;
    quizCompleted = false;

    document.getElementById("quizResult").textContent = "";
    document.getElementById("submitQuiz").disabled = false;

    const quiz = document.getElementById("quiz");
    quiz.replaceChildren();

    currentQuiz.forEach((question, index) => {
        const box = document.createElement("div");
        box.className = "quiz-question";

        const heading = document.createElement("h4");
        heading.textContent =
            (index + 1) + ". " + question.question;

        box.appendChild(heading);

        question.options.forEach((option, optionIndex) => {
            const label = document.createElement("label");

            const input = document.createElement("input");
            input.type = "radio";
            input.name = "question" + index;
            input.value = optionIndex;

            label.append(input, document.createTextNode(option));
            box.appendChild(label);
        });

        quiz.appendChild(box);
    });
}


// Submit and calculate quiz score
function submitQuiz() {
    if (quizCompleted) return;

    let score = 0;
    let unanswered = [];

    currentQuiz.forEach((question, index) => {
        const selected = document.querySelector(
            'input[name="question' + index + '"]:checked'
        );

        if (!selected) {
            unanswered.push(index + 1);
            return;
        }

        if (Number(selected.value) === question.answer) {
            score++;
        }
    });

    if (unanswered.length > 0) {
        document.getElementById("quizResult").textContent =
            "Please answer question(s): " + unanswered.join(", ");
        return;
    }

    quizCompleted = true;

    const total = currentQuiz.length;
    const percentage = Math.round((score / total) * 100);
    const earnedStars = Math.round((score / total) * 5);

    // Read previous dashboard values
    let oldStars = Number(localStorage.getItem("stars") || 0);
    let oldQuizzes = Number(localStorage.getItem("quizzes") || 0);
    let oldBest = Number(localStorage.getItem("bestScore") || 0);

    oldStars += earnedStars;
    oldQuizzes++;
    oldBest = Math.max(oldBest, percentage);

    // Save dashboard values
    localStorage.setItem("stars", oldStars);
    localStorage.setItem("quizzes", oldQuizzes);
    localStorage.setItem("bestScore", oldBest);

    // Display results
    document.getElementById("quizResult").textContent =
        "🎉 You scored " + score + "/" + total +
        " (" + percentage + "%). You earned " +
        earnedStars + " ⭐ stars!";

    document.getElementById("stars").textContent = oldStars;
    document.getElementById("quizzes").textContent = oldQuizzes;
    document.getElementById("bestScore").textContent = oldBest + "%";

    document.getElementById("submitQuiz").disabled = true;

    // Show explanations
    currentQuiz.forEach((question, index) => {
        const explanation = document.createElement("p");
        explanation.style.marginTop = "10px";
        explanation.style.color = "#6655ce";

        explanation.textContent =
            "Correct answer: " +
            question.options[question.answer] +
            ". " + question.explanation;

        document.querySelectorAll(".quiz-question")[index]
            .appendChild(explanation);
    });
}


// Load saved dashboard information
function loadDashboard() {
    document.getElementById("stars").textContent =
        localStorage.getItem("stars") || 0;

    document.getElementById("quizzes").textContent =
        localStorage.getItem("quizzes") || 0;

    document.getElementById("bestScore").textContent =
        (localStorage.getItem("bestScore") || 0) + "%";
}

window.addEventListener("DOMContentLoaded", loadDashboard);
