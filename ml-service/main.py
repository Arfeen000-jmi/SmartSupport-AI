from fastapi import FastAPI
from pydantic import BaseModel, Field
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.pipeline import Pipeline

app = FastAPI(title="SmartSupport ML", version="1.0.0")

# Small starter dataset. Replace/expand with anonymized, labeled real tickets as the project grows.
TRAINING = [
    ("cannot log in forgot password account locked", "Account"),
    ("reset my password login verification code", "Account"),
    ("change email update profile account details", "Account"),
    ("payment charged twice invoice billing refund money", "Billing"),
    ("wrong amount on my bill subscription payment", "Billing"),
    ("need invoice receipt for my purchase", "Billing"),
    ("package has not arrived delivery tracking shipment", "Delivery"),
    ("wrong item delivered parcel damaged shipping", "Delivery"),
    ("where is my order courier delivery late", "Delivery"),
    ("laptop will not turn on device broken technical error", "Technical"),
    ("app crashes website not loading server error", "Technical"),
    ("wifi connection bug software installation issue", "Technical"),
    ("please return product and get my money back", "Refund"),
    ("cancel order request refund purchase", "Refund"),
    ("product defective want replacement or refund", "Refund"),
    ("how do I use this product general question", "General"),
    ("please explain features and product information", "General"),
]

model = Pipeline([
    ("tfidf", TfidfVectorizer(ngram_range=(1, 2), strip_accents="unicode")),
    ("classifier", LogisticRegression(max_iter=1000, class_weight="balanced")),
])
model.fit([x[0] for x in TRAINING], [x[1] for x in TRAINING])

class TicketText(BaseModel):
    title: str = Field(min_length=2, max_length=160)
    description: str = Field(min_length=5, max_length=5000)

def priority_for(text: str, category: str) -> str:
    t = text.lower()
    critical = ["completely down", "data breach", "hacked", "security breach", "all users", "business stopped"]
    high = ["urgent", "immediately", "charged twice", "fraud", "cannot access", "not working", "deadline", "angry"]
    if any(word in t for word in critical): return "Critical"
    if any(word in t for word in high) or category in {"Billing", "Refund"}: return "High"
    return "Medium" if category in {"Technical", "Delivery"} else "Low"

def sentiment_for(text: str) -> str:
    t = text.lower()
    negative = ["angry", "disappointed", "terrible", "unacceptable", "frustrated", "worst", "not working", "never", "complaint"]
    positive = ["thank you", "great", "excellent", "happy", "appreciate", "love"]
    score = sum(w in t for w in positive) - sum(w in t for w in negative)
    return "Positive" if score > 0 else "Negative" if score < 0 else "Neutral"

@app.get("/health")
def health():
    return {"status": "ok", "model": "TF-IDF + Logistic Regression"}

@app.post("/predict")
def predict(ticket: TicketText):
    text = f"{ticket.title}. {ticket.description}"
    category = model.predict([text])[0]
    probabilities = model.predict_proba([text])[0]
    confidence = float(max(probabilities))
    department = {
        "Account": "Account Support", "Billing": "Billing Support",
        "Delivery": "Delivery Support", "Technical": "Technical Support",
        "Refund": "Returns & Refunds", "General": "General Support"
    }[category]
    return {
        "category": category,
        "priority": priority_for(text, category),
        "sentiment": sentiment_for(text),
        "department": department,
        "confidence": round(confidence, 3),
        "model": "TF-IDF + Logistic Regression"
    }
