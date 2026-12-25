
from flask import Flask, request
from flask_cors import CORS
from urllib.parse import urlparse
import re

app = Flask(__name__)
CORS(app)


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
