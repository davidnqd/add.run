import { render } from 'preact';
import { App } from './components/App.jsx';
import './styles.css';

// The static text is for before the script runs; the app shows the same.
document.body.replaceChildren();
render(<App />, document.body);
