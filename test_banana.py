import requests
import json
import base64
import os

# URL API
url = "https://api.whomeai.com/v1/images/generations"

# Headers
headers = {
    "Content-Type": "application/json",
    "Authorization": "Bearer sk-demo"  # Thay bằng API key thật của bạn
}

# Dữ liệu gửi đi
data = {
    "model": "nano-banana",
    "prompt": "Image a cat on the moon",
    "n": 1,
    "size": "1024x1792"
}

# Gửi request POST
response = requests.post(url, headers=headers, data=json.dumps(data))

# Kiểm tra phản hồi
if response.status_code == 200:
    result = response.json()
    print("✅ API gọi thành công!")

    # Kiểm tra trường dữ liệu trong phản hồi
    if "data" in result and len(result["data"]) > 0:
        image_data = result["data"][0]

        # Nếu API trả về base64
        if "b64_json" in image_data:
            image_bytes = base64.b64decode(image_data["b64_json"])
            with open("output.png", "wb") as f:
                f.write(image_bytes)
            print("💾 Ảnh đã được lưu: output.png")

        # Nếu API trả về URL
        elif "url" in image_data:
            img_url = image_data["url"]
            img = requests.get(img_url)
            with open("output.png", "wb") as f:
                f.write(img.content)
            print(f"💾 Ảnh đã được tải từ URL và lưu: output.png\n🔗 {img_url}")

        else:
            print("⚠️ Không tìm thấy dữ liệu ảnh trong phản hồi.")
    else:
        print("⚠️ Phản hồi không chứa dữ liệu ảnh.")
else:
    print(f"❌ Lỗi: {response.status_code}")
    print(response.text)
