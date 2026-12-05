import React, { useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';

export const personalCodePrefix = 'VP-ID-';

export function issueEventCode() {
  return 'VP-' + crypto.randomUUID().slice(0, 8).toUpperCase();
}

function useQr(code) {
  const [image, setImage] = useState(null);

  useEffect(() => {
    if (!code) return;
    let live = true;
    QRCode.toDataURL(code, { width: 240, margin: 3 })
      .then(url => { if (live) setImage(url); })
      .catch(() => { if (live) setImage(null); });
    return () => { live = false; };
  }, [code]);

  return code ? image : null;
}

export function PassportQr({ name, code }) {
  const image = useQr(code);
  return <section className="card personal-qr" aria-labelledby="personal-qr-title">
    <div>
      <h2 id="personal-qr-title">Personal Passport QR</h2>
      <p><strong>{name}</strong></p>
      <p>Show this to an organiser to add your profile to their event’s applicant list.</p>
      <p><code>{code}</code></p>
      {image && <a href={image} download={code + '.png'}>Download personal QR</a>}
    </div>
    {image && <img className="pass-qr" src={image} alt="Personal Passport QR" width="144" height="144" />}
  </section>;
}

export function EventPass({ name, role, event, code, checkedIn }) {
  const image = useQr(checkedIn ? null : code);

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

export function PassScanner({ onScan, intake = false }) {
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
    <h3>{intake ? 'Scan Passport or event pass' : 'Scan volunteer pass'}</h3>
    {intake && <p>Scan a personal QR to review an applicant, or an event pass to check in.</p>}
    <form onSubmit={event => {
      event.preventDefault();
      setFeedback(onScan(code.trim().toUpperCase()) ?? '');
    }}>
      <label htmlFor="pass-code-input">Pass code</label>
      <div className="actions"><input id="pass-code-input" autoComplete="off" placeholder={intake ? personalCodePrefix + 'RILEY or VP-XXXXXXXX' : 'VP-XXXXXXXX'} value={code}
        onChange={event => setCode(event.target.value)} required />
      <button className="btn" type="submit">{intake ? 'Look up code' : 'Verify pass & check in'}</button></div>
    </form>
    <div className="actions">
      <button type="button" className="btn secondary" onClick={() => setCamera(value => !value)}>{camera ? 'Stop camera' : 'Use camera'}</button>
      <label className="pass-upload">Read QR image <input type="file" accept="image/*" aria-label="Read QR image" onChange={readFile} /></label>
    </div>
    {camera && <video className="pass-camera" ref={videoRef} muted playsInline />}
    <p role="status">{feedback}</p>
  </div>;
}
