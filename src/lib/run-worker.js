// Sends one message to a fresh worker and ends it after the reply or a time limit.
export function askWorker(url, message, timeout = 10000) {
  const worker = new Worker(url);
  return new Promise((resolve, reject) => {
    const finish = (settle, value) => {
      clearTimeout(timer);
      worker.terminate();
      settle(value);
    };
    const timer = setTimeout(() => finish(reject, new Error('That took too long and was stopped')), timeout);
    worker.onmessage = ({ data }) => (data.failure ? finish(reject, new Error(data.failure)) : finish(resolve, data));
    worker.onerror = (event) => finish(reject, new Error(event.message || 'The worker could not start'));
    worker.postMessage(message);
  });
}
