// Browser only. Hands a script and its input to a sealed frame and waits for the answer.
export function runScript(code, input, timeout = 5000) {
  const frame = Object.assign(document.createElement('iframe'), { src: '/runner.html', title: 'Script runner', hidden: true });
  // Scripts only: without allow-same-origin the frame can't reach anything of ours.
  frame.setAttribute('sandbox', 'allow-scripts');
  return new Promise((resolve, reject) => {
    const finish = (settle, value) => {
      clearTimeout(timer);
      removeEventListener('message', receive);
      frame.remove();
      settle(value);
    };
    const receive = ({ source, data }) => {
      if (source !== frame.contentWindow) return;
      // The frame has no origin to name, so the message goes to that window alone.
      if (data.ready) source.postMessage({ code, input }, '*');
      else finish(resolve, data);
    };
    const timer = setTimeout(() => finish(reject, new Error('The script did not finish. It was stopped, or the runner could not load while offline.')), timeout);
    addEventListener('message', receive);
    document.body.append(frame);
  });
}
