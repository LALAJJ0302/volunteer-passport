import React, { useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';

export function issueEventCode() {
  return 'VP-' + crypto.randomUUID().slice(0, 8).toUpperCase();
}

export function EventPass({ name, role, event, code, checkedIn }) {
  const [image, setImage] = useState(null);

  useEffect(() => {
    let live = true;
    if (code && !checkedIn) QRCode.toDataURL(code, { width: 240, margin: 3 })
      .then(url => { if (live) setImage(url); })
      .catch(() => { if (live) setImage(null); });
    return () => { live = false; };
  }, [code, checkedIn]);

  return <section className="event-pass" aria-label="Volunteer event pass">
    <div className="toolbar"><strong>Volunteer event pass</strong><span className="pill">{checkedIn ? 'Checked in' : 'Demo pass'}</span></div>
    <h3>{event.title}</h3><p>{name} · {role}</p>
    {checkedIn ? <p>Check-in recorded. Keep this as your event receipt.</p> : <>
      {image && <img className="pass-qr" src={image} alt="QR code for organiser check-in" width="170" height="170" />}
      <p><code>{code}</code></p>
      <div className="actions">
        {image && <a className="pass-download" href={image} download={code + '.png'}>Download QR</a>}
      </div>
      <small>Present the QR to the organiser or enter the code at the demo desk.</small>
    </>}
  </section>;
}

async function codeFromImage(source, width, height) {
  const { default: decodeQr } = await import('jsqr');
  const canvas = document.createElement('canvas');
  const scale = Math.min(1, 960 / Math.max(width, height));
  canvas.width = Math.max(1, Math.round(width * scale));
  canvas.height = Math.max(1, Math.round(height * scale));
  const context = canvas.getContext('2d');
  context.drawImage(source, 0, 0, canvas.width, canvas.height);
  const frame = context.getImageData(0, 0, canvas.width, canvas.height);
  return decodeQr(frame.data, frame.width, frame.height)?.data ?? '';
}

export function PassScanner({ onScan }) {
  const [code, setCode] = useState('');
  const [feedback, setFeedback] = useState('');
  const [camera, setCamera] = useState(false);
  const videoRef = useRef(null);
  const onScanRef = useRef(onScan);
  onScanRef.current = onScan;

  useEffect(() => {
    if (!camera) return;
    let stream;
    let ended = false;
    let timer;
    async function scan() {
      const video = videoRef.current;
      if (ended || !video) return;
      try {
        const decoded = video.videoWidth ? await codeFromImage(video, video.videoWidth, video.videoHeight) : '';
        if (ended) return;
        if (decoded) {
          setFeedback(onScanRef.current(decoded.trim().toUpperCase()) ?? '');
          setCamera(false);
          return;
        }
        timer = setTimeout(scan, 230);
      } catch {
        if (!ended) {
          setFeedback('Camera could not read a QR. Try an image or the pass code.');
          setCamera(false);
        }
      }
    }
    async function start() {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
        if (ended) {
          stream.getTracks().forEach(track => track.stop());
          return;
        }
        const video = videoRef.current;
        video.srcObject = stream;
        await video.play();
        scan();
      } catch {
        if (!ended) {
          setFeedback('Camera unavailable. Upload the QR image or enter the pass code.');
          setCamera(false);
        }
      }
    }
    start();
    return () => {
      ended = true;
      clearTimeout(timer);
      stream?.getTracks().forEach(track => track.stop());
    };
  }, [camera]);

  async function readFile(change) {
    const file = change.target.files[0];
    change.target.value = '';
    if (!file) return;
    let image;
    try {
      image = await createImageBitmap(file);
      const decoded = await codeFromImage(image, image.width, image.height);
      setFeedback(decoded ? onScan(decoded.trim().toUpperCase()) ?? '' : 'No QR code found in this image.');
    } catch {
      setFeedback('Could not read this image. Try a PNG or enter the pass code.');
    } finally {
      image?.close();
    }
  }

  return <div className="pass-scanner">
    <h3>Scan volunteer pass</h3>
    <form onSubmit={event => {
      event.preventDefault();
      setFeedback(onScan(code.trim().toUpperCase()) ?? '');
    }}>
      <label htmlFor="pass-code-input">Pass code</label>
      <div className="actions"><input id="pass-code-input" autoComplete="off" placeholder="VP-XXXXXXXX" value={code}
        onChange={event => setCode(event.target.value)} required />
      <button className="btn" type="submit">Verify pass &amp; check in</button></div>
    </form>
    <div className="actions">
      <button type="button" className="btn secondary" onClick={() => setCamera(value => !value)}>{camera ? 'Stop camera' : 'Use camera'}</button>
      <label className="pass-upload">Read QR image <input type="file" accept="image/*" aria-label="Read QR image" onChange={readFile} /></label>
    </div>
    {camera && <video className="pass-camera" ref={videoRef} muted playsInline />}
    <p role="status">{feedback}</p>
  </div>;
}
