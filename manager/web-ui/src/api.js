// Every request the web UI makes to the backend (manager/app.py).
//
// Responses are parsed as JSON without checking their status, and nothing
// here handles errors: that's how the app has always behaved, and it's kept
// as-is until it's fixed (MIGRATION.md, Phase 4 bug 10).
import { API_HOST } from './config.js';

function postJSON(url, body) {
  return fetch(url, {
    method: 'post',
    headers: {
      'Accept': 'application/json',
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(body)
  }).then(response => response.json());
}

function getJSON(url) {
  return fetch(url).then(response => response.json());
}

export function createApi(host) {
  return {
    versions: () => getJSON(`${host}/versions.json`),
    examples: () => getJSON(`${host}/static/examples/examples.json`),
    pcaps: () => getJSON(`${host}/pcaps.json`),

    run: ({ sources, version, pcap }) => postJSON(`${host}/run`, { sources, version, pcap }),
    files: (job) => getJSON(`${host}/files/${job}.json`),
    saved: (job) => getJSON(`${host}/saved/${job}`),
    format: (sources) => postJSON(`${host}/format`, { sources }),

    pcapExists: (checksum) => getJSON(`${host}/pcap/${checksum}`),

    // Uses XMLHttpRequest rather than fetch, for upload progress. Resolves
    // when the server answers 200, and rejects otherwise.
    uploadPcap(file, checksum, onProgress) {
      return new Promise((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.upload.addEventListener('progress', function(e) {
          if (e.lengthComputable) {
            onProgress(Math.round((e.loaded * 100) / e.total));
          }
        }, false);
        xhr.onreadystatechange = function() {
          if (xhr.readyState !== XMLHttpRequest.DONE) return;
          if (xhr.status === 200) {
            resolve();
          } else {
            reject(new Error(`pcap upload failed: HTTP ${xhr.status}`));
          }
        };

        const fd = new FormData();
        fd.append('pcap', file);

        xhr.open('POST', `${host}/pcap/upload/${checksum}`, true);
        xhr.send(fd);
      });
    },
  };
}

export const api = createApi(API_HOST);
