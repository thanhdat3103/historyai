import os
# from groq import Groq

# client = Groq(api_key=os.getenv("GROQ_API_KEY",""))
# completion = client.chat.completions.create(
#     model="openai/gpt-oss-120b",
#     messages=[
#       {
#         "role": "user",
#         "content": ""
#       }
#     ],
#     temperature=1,
#     max_completion_tokens=8192,
#     top_p=1,
#     reasoning_effort="medium",
#     stream=True,
#     stop=None
# )

# for chunk in completion:
#     print(chunk.choices[0].delta.content or "", end="")


import requests
import json

url = "http://localhost:8080/api/ai/generate"

payload = {
    "prompt": "Hello",
    "model": "openai/gpt-oss-120b",
    "temperature": 0.2
}

headers = {
    "Content-Type": "application/json"
}

response = requests.post(url, headers=headers, data=json.dumps(payload))

# In ra kết quả
print(response.status_code)
print(response.json())