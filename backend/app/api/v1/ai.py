from fastapi import APIRouter, HTTPException
from fastapi.responses import JSONResponse
from pydantic import BaseModel
from typing import Optional, List
import os
import time
import uuid
import json
import requests
import random
import base64

from ...core.config import settings

router = APIRouter()

# -------- LLM ---------
class GenerateRequest(BaseModel):
    prompt: str
    context: Optional[str] = None
    model: str = "openai/gpt-oss-120b"
    temperature: float = 1.0

class GenerateResponse(BaseModel):
    content: str

@router.post("/generate", response_model=GenerateResponse)
def generate_text(payload: GenerateRequest):
    # Fallback to the key used in test_llm.py when env is not set
    api_key = os.getenv("GROQ_API_KEY") or ""
    if not api_key:
        raise HTTPException(status_code=500, detail="Missing GROQ_API_KEY in environment")

    try:
        from groq import Groq  # type: ignore
    except Exception:
        raise HTTPException(status_code=500, detail="groq package not installed on server")

    if not api_key or not api_key.startswith(("gsk_", "sk_")):
        raise HTTPException(status_code=500, detail="GROQ_API_KEY is missing or invalid on server")

    client = Groq(api_key=api_key)
    messages = [{"role": "user", "content": (payload.prompt or "").strip()}]
    if payload.context:
        messages.insert(0, {"role": "system", "content": f"Context: {payload.context}"})

    # Attempt with requested model; on failure, retry with a common fallback model
    def _call(model_name: str):
        # Use parameters compatible with current Groq SDK
        return client.chat.completions.create(
            model=model_name,
            messages=messages,
            temperature=payload.temperature,
            max_tokens=1024,
            top_p=1,
            stream=True,
        )

    try:
        comp = _call(payload.model)
    except Exception as e1:
        try:
            fallback_model = "llama-3.1-70b-versatile"
            comp = _call(fallback_model)
        except Exception as e2:
            # Return concise but informative error
            raise HTTPException(status_code=500, detail=f"LLM error: {type(e2).__name__}: {e2}")

    # Aggregate streaming chunks
    out = []
    for chunk in comp:
        try:
            part = chunk.choices[0].delta.content or ""
        except Exception:
            part = ""
        if part:
            out.append(part)
    return {"content": "".join(out)}


# -------- TTS ---------
class TTSRequest(BaseModel):
    text: str
    voice: str = "thuminh"
    speed: str = ""
    story_id: Optional[str] = None
    slide_index: Optional[int] = None  # 1-based index

class TTSResponse(BaseModel):
    audio_url: Optional[str] = None

@router.post("/tts", response_model=TTSResponse)
def tts_speak(req: TTSRequest):
    token = os.getenv("VIETTEL_TTS_TOKEN") or settings.VIETTEL_TTS_TOKEN or ""
    if not token:
        raise HTTPException(status_code=500, detail="VIETTEL_TTS_TOKEN is not configured on server")

    url = "https://viettelai.vn/tts/speech_synthesis"
    headers = {
        "accept": "*/*",
        "Content-Type": "application/json",
    }
    # default values
    voice = req.voice or "hn-quynhanh"
    try:
        speed = float(req.speed) if str(req.speed).strip() != "" else 1.0
    except Exception:
        speed = 1.0

    # Prepare dir
    media_root = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "..", "media", "tts"))
    os.makedirs(media_root, exist_ok=True)
    public_url: Optional[str] = None
    if req.story_id and req.slide_index and req.slide_index > 0:
        story_dir = os.path.join(media_root, f"story_{req.story_id}")
        os.makedirs(story_dir, exist_ok=True)
        fname = f"slide_{int(req.slide_index)}.mp3"
        fpath = os.path.join(story_dir, fname)
        if os.path.exists(fpath) and os.path.getsize(fpath) > 0:
            return {"audio_url": f"/media/tts/story_{req.story_id}/{fname}"}
        target_path = fpath
        public_url = f"/media/tts/story_{req.story_id}/{fname}"
    else:
        target_path = os.path.join(media_root, f"{uuid.uuid4().hex}.mp3")

    payload = {
        "text": req.text,
        "voice": voice,
        "speed": speed,
        "tts_return_option": 3,
        "token": token,
        "without_filter": False,
    }
    # simple retries
    attempt = 0
    last_err = None
    while attempt < 3:
        attempt += 1
        try:
            res = requests.post(url, headers=headers, data=json.dumps(payload), timeout=30)
            if res.status_code == 200 and len(res.content) > 0:
                with open(target_path, "wb") as f:
                    f.write(res.content)
                if not public_url:
                    public_url = f"/media/tts/{os.path.basename(target_path)}"
                return {"audio_url": public_url}
            last_err = f"status={res.status_code} body={res.text[:200]}"
        except Exception as e:  # noqa: BLE001
            last_err = str(e)
        time.sleep(0.6 * attempt)
    raise HTTPException(status_code=502, detail=f"Viettel TTS failed: {last_err}")


# -------- Random Image ---------
class ImageResponse(BaseModel):
    url: str

@router.get("/random_image", response_model=ImageResponse)
def random_image():
    # Same location as mounted in main.py: project_root/image
    base = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "..", "..", "image"))
    if not os.path.isdir(base):
        raise HTTPException(status_code=404, detail="images folder not found")
    files = [f for f in os.listdir(base) if f.lower().endswith((".png", ".jpg", ".jpeg", ".webp", ".gif"))]
    if not files:
        raise HTTPException(status_code=404, detail="no images in folder")
    pick = random.choice(files)
    return {"url": f"/images/{pick}"}

class ImagesStats(BaseModel):
    exists: bool
    count: int

@router.get("/images_stats", response_model=ImagesStats)
def images_stats():
    base = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "..", "..", "image"))
    ok = os.path.isdir(base)
    cnt = 0
    if ok:
        cnt = len([f for f in os.listdir(base) if f.lower().endswith((".png", ".jpg", ".jpeg", ".webp", ".gif"))])
    return {"exists": ok, "count": cnt}

# -------- Generate Image via external API ---------
class ImageGenRequest(BaseModel):
    prompt: str
    story_id: Optional[str] = None
    slide_index: Optional[int] = None
    size: str = "1280x720"  # fit UI landscape

class ImageGenResponse(BaseModel):
    url: str

@router.post("/image_generate", response_model=ImageGenResponse)
def image_generate(req: ImageGenRequest):
    # decide output path
    media_root = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "..", "media", "images"))
    subdir = "misc"
    name = f"{uuid.uuid4().hex}.png"
    if req.story_id and req.slide_index and req.slide_index > 0:
        subdir = f"story_{req.story_id}"
        name = f"slide_{int(req.slide_index)}.png"
    out_dir = os.path.join(media_root, subdir)
    os.makedirs(out_dir, exist_ok=True)
    out_path = os.path.join(out_dir, name)

    # If file already exists and is non-empty, return immediately
    if os.path.exists(out_path) and os.path.getsize(out_path) > 0:
        return {"url": f"/media/images/{subdir}/{name}"}

    api_key = os.getenv("WHOMEAI_API_KEY") or ""
    if not api_key:
        raise HTTPException(status_code=500, detail="Missing WHOMEAI_API_KEY in environment")
    url = "https://api.whomeai.com/v1/images/generations"
    headers = {
        "Content-Type": "application/json",
        "Authorization": f"Bearer {api_key}",
    }
    payload = {
        "model": "nano-banana",
        "prompt": req.prompt,
        "n": 1,
        "size": req.size or "1280x720",
    }

    try:
        r = requests.post(url, headers=headers, data=json.dumps(payload), timeout=60)
    except Exception as e:
        raise HTTPException(status_code=502, detail=f"Image API request failed: {e}")
    if r.status_code != 200:
        raise HTTPException(status_code=502, detail=f"Image API error {r.status_code}: {r.text[:200]}")

    data = r.json()
    items = data.get("data") or []
    if not items:
        raise HTTPException(status_code=502, detail="Image API returned no data")
    item = items[0]

    # save either base64 or URL
    if "b64_json" in item:
        try:
            img_bytes = base64.b64decode(item["b64_json"])
            with open(out_path, "wb") as f:
                f.write(img_bytes)
        except Exception as e:
            raise HTTPException(status_code=502, detail=f"Failed to decode image: {e}")
    elif "url" in item:
        try:
            resp = requests.get(item["url"], timeout=60)
            if resp.status_code != 200:
                raise HTTPException(status_code=502, detail=f"Download image failed: {resp.status_code}")
            with open(out_path, "wb") as f:
                f.write(resp.content)
        except HTTPException:
            raise
        except Exception as e:
            raise HTTPException(status_code=502, detail=f"Download image error: {e}")
    else:
        raise HTTPException(status_code=502, detail="Unknown image payload")

    public_url = f"/media/images/{subdir}/{name}"
    return {"url": public_url}

# -------- Precache TTS for slides ---------
class PrecacheTTSRequest(BaseModel):
    story_id: str
    script: str
    slides_count: int
    voice: str = "thuminh"
    speed: str = ""

class PrecacheTTSResponse(BaseModel):
    audio_urls: List[str]
    errors: List[str] = []

def _split_sections(script: str, count: int) -> List[str]:
    txt = (script or '').strip()
    if not txt:
        return [""] * max(1, count)
    # Try labeled parts
    parts = txt.replace("\r", "").split("\n")
    tokens = "\n".join(parts)
    segs: List[str] = []
    tmp = tokens.split("PHẦN ")
    if len(tmp) > 1:
        # Re-add lost marker and split bodies
        for t in tmp:
            if not t.strip():
                continue
            # cut like: '1: body...'
            body = t.split(":", 1)
            if len(body) == 2:
                segs.append(body[1].strip())
    if not segs:
        # sentence grouping
        sentences = [s for s in __import__('re').split(r"(?<=[.!?…])\s+", txt) if s]
        per = max(1, -(-len(sentences)//max(1, count)))
        for i in range(0, len(sentences), per):
            segs.append(" ".join(sentences[i:i+per]))
    # normalize to desired count
    if len(segs) < count:
        segs += [""] * (count - len(segs))
    if len(segs) > count:
        segs = segs[:count]
    return segs

@router.post("/precache_tts", response_model=PrecacheTTSResponse)
def precache_tts(req: PrecacheTTSRequest):
    # Prepare dir
    tts_root = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "..", "media", "tts"))
    story_dir = os.path.join(tts_root, f"story_{req.story_id}")
    os.makedirs(story_dir, exist_ok=True)

    token = os.getenv("VIETTEL_TTS_TOKEN") or ""
    if not token:
        raise HTTPException(status_code=500, detail="VIETTEL_TTS_TOKEN is not configured on server")
    url = "https://viettelai.vn/tts/speech_synthesis"
    headers = {
        "accept": "*/*",
        "Content-Type": "application/json",
    }

    sections = _split_sections(req.script, max(1, int(req.slides_count)))
    out_urls: List[str] = []
    errors: List[str] = []
    for idx, text in enumerate(sections, start=1):
        fname = f"slide_{idx}.mp3"
        fpath = os.path.join(story_dir, fname)
        if os.path.exists(fpath) and os.path.getsize(fpath) > 0:
            out_urls.append(f"/media/tts/story_{req.story_id}/{fname}")
            continue
        # Ensure non-empty text so every slide gets an mp3
        if not text.strip():
            text = f"Phần {idx}"
        attempt = 0
        last_err = None
        while attempt < 3:
            attempt += 1
            try:
                payload = {
                    "text": text,
                    "voice": "hn-quynhanh",
                    "speed": 1,
                    "tts_return_option": 3,
                    "token": token,
                    "without_filter": False,
                }
                r = requests.post(url, headers=headers, data=json.dumps(payload), timeout=30)
                if r.status_code == 200 and len(r.content) > 0:
                    with open(fpath, "wb") as f:
                        f.write(r.content)
                    out_urls.append(f"/media/tts/story_{req.story_id}/{fname}")
                    break
                last_err = f"status={r.status_code} body={r.text[:200]}"
            except Exception as e:  # noqa: BLE001
                last_err = str(e)
            time.sleep(0.8 * attempt)
        if len(out_urls) < idx:  # this slide failed
            errors.append(f"slide {idx}: {last_err}")
            out_urls.append("")

    return {"audio_urls": out_urls, "errors": errors}

@router.get("/tts_list", response_model=PrecacheTTSResponse)
def list_cached_tts(story_id: str):
    tts_root = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "..", "media", "tts"))
    story_dir = os.path.join(tts_root, f"story_{story_id}")
    urls: List[str] = []
    if os.path.isdir(story_dir):
        def slide_no(name: str) -> int:
            try:
                base = os.path.splitext(name)[0]
                if base.startswith("slide_"):
                    return int(base.split("_",1)[1])
            except Exception:
                pass
            return 10**9
        for name in sorted(os.listdir(story_dir), key=slide_no):
            if name.lower().endswith('.mp3') and os.path.getsize(os.path.join(story_dir, name)) > 0:
                urls.append(f"/media/tts/story_{story_id}/{name}")
    return {"audio_urls": urls}

# -------- Persist async audio to cache ---------
class FetchAsyncRequest(BaseModel):
    story_id: str
    slide_index: int
    async_url: str

class FetchAsyncResponse(BaseModel):
    audio_url: str

@router.post("/fetch_async", response_model=FetchAsyncResponse)
def fetch_async_to_cache(req: FetchAsyncRequest):
    if req.slide_index <= 0:
        raise HTTPException(status_code=400, detail="invalid slide_index")
    media_root = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "..", "media", "tts"))
    story_dir = os.path.join(media_root, f"story_{req.story_id}")
    os.makedirs(story_dir, exist_ok=True)
    fname = f"slide_{int(req.slide_index)}.mp3"
    fpath = os.path.join(story_dir, fname)
    # If already exists and non-empty, return
    if os.path.exists(fpath) and os.path.getsize(fpath) > 0:
        return {"audio_url": f"/media/tts/story_{req.story_id}/{fname}"}
    # Try to download async_url
    try:
        r = requests.get(req.async_url, timeout=20)
        ct = (r.headers.get("content-type") or "").lower()
        if r.status_code != 200 or not (ct.startswith("audio") or ct == "application/octet-stream" or len(r.content) > 0):
            raise HTTPException(status_code=502, detail=f"async not ready: status={r.status_code} ct={ct}")
        with open(fpath, "wb") as f:
            f.write(r.content)
    except HTTPException:
        raise
    except Exception as e:  # noqa: BLE001
        raise HTTPException(status_code=502, detail=f"fetch_async error: {e}")
    return {"audio_url": f"/media/tts/story_{req.story_id}/{fname}"}