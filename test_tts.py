import requests

url = 'https://api.fpt.ai/hmi/tts/v5'

payload = 'xin chào mình là hiếu'
headers = {
    'api-key': 'mzwF7uWcDeNa4OQERwbrAgTV0qVrKtSa',
    'speed': '',
    'voice': 'thuminh'
}

response = requests.request('POST', url, data=payload.encode('utf-8'), headers=headers)

print(response.text)

# response.text = {"async":"https://file01.fpt.ai/text2speech-v5/short/2025-10-29/82356c3d1f0d539295c3f692f146d162.mp3","error":0,"message":"The content will be returned after a few seconds under the async link.","request_id":"773cd773-3c72-48c9-aaff-9b5ec571dacc"}