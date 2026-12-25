
import { useState, useEffect, useRef } from "react";
import "./App.css";

function App() {
  const [backendStatus, setBackendStatus] = useState("Checking...");
  const [videoUrl, setVideoUrl] = useState("");
  const [previewUrl, setPreviewUrl] = useState("");
  const [previewType, setPreviewType] = useState("direct");
  const [previewError, setPreviewError] = useState("");
  const [startTime, setStartTime] = useState("");
  const [endTime, setEndTime] = useState("");
  const [message, setMessage] = useState("");
  const [status, setStatus] = useState("idle");

  const videoRef = useRef(null);

  useEffect(() => {
    fetch("http://127.0.0.1:5000/api/health")
      .then((response) => response.json())
      .then((data) => {
        setBackendStatus(data.message);
      })
      .catch(() => {
        setBackendStatus("Backend connection failed!");
      });
  }, []);

  const parseTime = (time) => {
    const parts = time.split(":").map(Number);

    if (parts.length === 2) {
      return parts[0] * 60 + parts[1];
    }

    return parts[0] * 3600 + parts[1] * 60 + parts[2];
  };

  const handleSeekStart = () => {
    if (!videoRef.current || !startTime.trim()) {
      return;
    }

    videoRef.current.currentTime = parseTime(startTime);
  };

  const handleSeekEnd = () => {
    if (!videoRef.current || !endTime.trim()) {
      return;
    }

    videoRef.current.currentTime = parseTime(endTime);
  };

  const handleVideoTimeUpdate = () => {
    if (!videoRef.current || !endTime.trim()) {
      return;
    }

    const end = parseTime(endTime);

    if (videoRef.current.currentTime >= end) {
      videoRef.current.pause();
    }
  };

  const handlePreview = () => {
    if (!videoUrl.trim()) {
      setPreviewError("Please enter a video URL.");
      setPreviewUrl("");
      return;
    }

    try {
      const url = new URL(videoUrl);
      const hostname = url.hostname.replace(/^www\./, "");

      if (
        hostname === "youtu.be" ||
        hostname === "youtube.com" ||
        hostname === "m.youtube.com"
      ) {
        const videoId =
          hostname === "youtu.be"
            ? url.pathname.slice(1).split("/")[0]
            : url.searchParams.get("v") ||
              url.pathname.split("/")[2];

        if (videoId && /^[a-zA-Z0-9_-]{11}$/.test(videoId)) {
          setPreviewType("youtube");
          setPreviewError("");
          setPreviewUrl(
            `https://www.youtube-nocookie.com/embed/${videoId}`
          );
          return;
        }

        setPreviewError("Invalid YouTube video URL.");
        setPreviewUrl("");
        return;
      }

      if (url.protocol !== "http:" && url.protocol !== "https:") {
        setPreviewError("Please enter a valid video URL.");
        setPreviewUrl("");
        return;
      }

      setPreviewType("direct");
      setPreviewError("");
      setPreviewUrl(url.href);
    } catch {
      setPreviewError("Please enter a valid video URL.");
      setPreviewUrl("");
    }
  };

  const handleTrim = () => {
    if (!videoUrl.trim()) {
      setMessage("Please enter a video URL.");
      return;
    }

    try {
      const url = new URL(videoUrl);

      if (url.protocol !== "http:" && url.protocol !== "https:") {
        setMessage("Please enter a valid HTTP or HTTPS video URL.");
        return;
      }
    } catch {
      setMessage("Please enter a valid video URL.");
      return;
    }

    if (!startTime.trim() || !endTime.trim()) {
      setMessage("Please enter start and end times.");
      return;
    }

    const timePattern = /^\d{2}:\d{2}(:\d{2})?$/;

    if (!timePattern.test(startTime) || !timePattern.test(endTime)) {
      setMessage("Enter time in MM:SS or HH:MM:SS format.");
      return;
    }

    const start = parseTime(startTime);
    const end = parseTime(endTime);

    if (end <= start) {
      setMessage("End time must be greater than start time.");
      return;
    }

    setStatus("processing");
    setMessage("");

    fetch("http://127.0.0.1:5000/api/trim", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        videoUrl: videoUrl,
        startTime: startTime,
        endTime: endTime
      })
    })
      .then((response) => response.json())
      .then((data) => {
        setMessage(data.message);
        setStatus("idle");
      })
      .catch(() => {
        setMessage("Unable to connect to ClipSnap backend.");
        setStatus("idle");
      });
  };

  return (
    <div className="app">
      <header className="header">
        <h2>✂️ ClipSnap</h2>
        <span>Smart Video Clipper</span>
      </header>

      <main className="main-container">
        <p className="note">
          Backend Status: {backendStatus}
        </p>

        <h1>Clip Your Favourite Moments</h1>
        <p>Paste a video URL, select the time, and download your clip.</p>

        <div className="clip-card">
          <label>Video URL</label>

          <input
            type="url"
            placeholder="Paste YouTube or supported video URL here"
            value={videoUrl}
            onChange={(e) => setVideoUrl(e.target.value)}
          />

          <button
            type="button"
            onClick={handlePreview}
            className="trim-button"
          >
            ▶ Load Preview
          </button>

          {previewUrl && (
            <div className="video-preview">
              <h3>Video Preview</h3>

              {previewType === "youtube" ? (
                <iframe
                  key={previewUrl}
                  src={previewUrl}
                  title="YouTube video player"
                  width="100%"
                  height="315"
                  style={{ border: 0 }}
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                  referrerPolicy="strict-origin-when-cross-origin"
                  allowFullScreen
                />
              ) : (
                <video
                  ref={videoRef}
                  key={previewUrl}
                  src={previewUrl}
                  controls
                  width="100%"
                  onTimeUpdate={handleVideoTimeUpdate}
                  onError={() =>
                    setPreviewError(
                      "Unable to preview this video. Please check the direct video URL."
                    )
                  }
                />
              )}

              {previewError && (
                <p className="error-message">{previewError}</p>
              )}
            </div>
          )}

          {previewError && !previewUrl && (
            <p className="error-message">{previewError}</p>
          )}

          <div className="time-container">
            <label>Start Time:</label>

            <input
              type="text"
              placeholder="00:00"
              value={startTime}
              onChange={(e) => setStartTime(e.target.value)}
            />

            <button type="button" onClick={handleSeekStart}>
              Go to Start
            </button>

            <label>End Time:</label>

            <input
              type="text"
              placeholder="01:00"
              value={endTime}
              onChange={(e) => setEndTime(e.target.value)}
            />

            <button type="button" onClick={handleSeekEnd}>
              Go to End
            </button>
          </div>

          <button className="trim-button" onClick={handleTrim}>
            ✂️ Trim & Download
          </button>

          {message && <p className="note">{message}</p>}

          {status === "processing" && (
            <p className="note">Preparing your video clip...</p>
          )}

          <p className="note">
            Supported video sources only. Processing availability depends on
            video access permissions.
          </p>
        </div>
      </main>
    </div>
  );
}

export default App;
