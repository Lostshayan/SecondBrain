from pathlib import Path
import httpx
from bs4 import BeautifulSoup
from PIL import Image
from pypdf import PdfReader
from docx import Document as DocxDocument

try:
    import pytesseract
except ImportError:
    pytesseract = None


def extract_text_from_file(file_path: str, source_type: str) -> str:
    path = Path(file_path)
    if not path.exists():
        raise FileNotFoundError(f"Uploaded file not found: {file_path}")

    ext = path.suffix.lower()

    if ext == ".pdf" or source_type == "pdf":
        reader = PdfReader(str(path))
        pages = [page.extract_text() or "" for page in reader.pages]
        return "\n\n".join(p.strip() for p in pages if p.strip())

    if ext in {".docx", ".doc"} or source_type == "docx":
        doc = DocxDocument(str(path))
        return "\n".join(p.text.strip() for p in doc.paragraphs if p.text.strip())

    if ext in {".png", ".jpg", ".jpeg", ".webp", ".bmp", ".tiff"} or source_type == "image":
        with Image.open(path) as img:
            meta = f"Image file: {path.name} ({img.width}x{img.height}, {img.mode})."
            if pytesseract is not None:
                try:
                    ocr = pytesseract.image_to_string(img).strip()
                    if ocr:
                        return f"{meta}\n\nExtracted OCR text:\n{ocr}"
                except Exception:
                    pass
            return meta

    return path.read_text(encoding="utf-8", errors="ignore").strip()


def extract_text_from_url(url: str) -> tuple[str, str]:
    """Fetch a webpage and return (title, cleaned_text)."""
    resp = httpx.get(url, timeout=15.0, follow_redirects=True, headers={"User-Agent": "SecondBrainBot/1.0"})
    resp.raise_for_status()
    soup = BeautifulSoup(resp.text, "html.parser")
    for tag in soup(["script", "style", "noscript", "nav", "footer", "header"]):
        tag.decompose()
    title = (soup.title.string.strip() if soup.title and soup.title.string else url)[:500]
    text = "\n".join(line.strip() for line in soup.get_text("\n").splitlines() if line.strip())
    return title, text
