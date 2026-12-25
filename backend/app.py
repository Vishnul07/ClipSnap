
from flask import Flask, request
from flask_cors import CORS
from urllib.parse import urlparse
import re
import os
import subprocess
import uuid
import requests
import socket
import ipaddress

app = Flask(__name__)
CORS(app)

OUTPUT_FOLDER = os.path.join(os.path.dirname(__file__), "outputs")

os.makedirs(OUTPUT_FOLDER, exist_ok=True)
FFMPEG_PATH = r"C:\Users\vishn\Downloads\ffmpeg-9.1-essentials_build\ffmpeg-9.1-essentials_build\bin\ffmpeg.exe"

#trim video file
def trim_video_file(input_path, output_path, start_seconds, duration):
    command = [
        FFMPEG_PATH,
        "-y",
        "-ss", str(start_seconds),
        "-i", input_path,
        "-t", str(duration),
        "-c:v", "libx264",
        "-c:a", "aac",
        "-movflags", "+faststart",
        output_path
    ]
    subprocess.run(
        command,
        check=True,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE
    )

# for download video using url
def validate_public_url(url):
    parsed = urlparse(url)

    if parsed.scheme not in ["http", "https"] or not parsed.hostname:
        raise ValueError("Invalid video URL.")

    hostname = parsed.hostname.lower()

    try:
        addresses = socket.getaddrinfo(hostname, None)
    except socket.gaierror:
        raise ValueError("Unable to resolve video URL.")

    for address in addresses:
        ip = ipaddress.ip_address(address[4][0])

        if not ip.is_global:
            raise ValueError("Private or restricted URLs are not allowed.")
def download_video(video_url, output_path):
    validate_public_url(video_url)
    parsed_url = urlparse(video_url)
    hostname = (parsed_url.hostname or "").lower()

    if hostname in [
        "youtube.com",
        "www.youtube.com",
        "youtu.be",
        "m.youtube.com"
    ]:
        raise ValueError(
            "YouTube URLs cannot be downloaded directly. "
            "Use a direct video file URL."
        )

    response = requests.get(
        video_url,
        stream=True,
        timeout=(10, 60),
        allow_redirects=False
    )

    try:
        if response.is_redirect:
            raise ValueError("Redirect URLs are not supported.")

        response.raise_for_status()

        content_type = response.headers.get("Content-Type", "").lower()

        if not content_type.startswith("video/"):
            raise ValueError("URL must point directly to a video file.")

        max_size = 100 * 1024 * 1024
        downloaded = 0

        with open(output_path, "wb") as file:
            for chunk in response.iter_content(chunk_size=8192):
                if not chunk:
                    continue

                downloaded += len(chunk)

                if downloaded > max_size:
                    raise ValueError("Video size exceeds 100 MB limit.")

                file.write(chunk)

    except Exception:
        if os.path.exists(output_path):
            os.remove(output_path)
        raise

    finally:
        response.close()


@app.route("/")
def home():
    return "ClipSnap Backend is running!"


@app.route("/api/health")
def health():
    return {
        "status": "success",
        "message": "ClipSnap API is working!"
    }


@app.route("/api/trim", methods=["POST"])
def trim_video():
    data = request.get_json()

    if not data:
        return {
            "status": "error",
            "message": "No data received!"
        }, 400

    video_url = data.get("videoUrl")
    start_time = data.get("startTime")
    end_time = data.get("endTime")

    if not video_url or not start_time or not end_time:
        return {
            "status": "error",
            "message": "Please provide all required details."
        }, 400

    parsed_url = urlparse(video_url)

    if parsed_url.scheme not in ["http", "https"] or not parsed_url.netloc:
        return {
            "status": "error",
            "message": "Invalid video URL!"
        }, 400

    time_pattern = r"^\d{2}:\d{2}(:\d{2})?$"

    if not re.match(time_pattern, start_time) or not re.match(time_pattern, end_time):
        return {
            "status": "error",
            "message": "Invalid time format! Use MM:SS or HH:MM:SS."
        }, 400

    def to_seconds(value):
        parts = list(map(int, value.split(":")))

        if len(parts) == 2:
            minutes, seconds = parts

            if seconds > 59:
                return None

            return minutes * 60 + seconds

        hours, minutes, seconds = parts

        if minutes > 59 or seconds > 59:
            return None

        return hours * 3600 + minutes * 60 + seconds

    start_seconds = to_seconds(start_time)
    end_seconds = to_seconds(end_time)

    if start_seconds is None or end_seconds is None:
        return {
            "status": "error",
            "message": "Invalid time range! Minutes and seconds must be between 00 and 59 where applicable."
        }, 400

    if end_seconds <= start_seconds:
        return {
            "status": "error",
            "message": "End time must be greater than start time!"
        }, 400

    return {
        "status": "success",
        "message": "Video details received successfully!",
        "videoUrl": video_url,
        "startTime": start_time,
        "endTime": end_time
    }


if __name__ == "__main__":
    app.run(debug=True, port=5000)
