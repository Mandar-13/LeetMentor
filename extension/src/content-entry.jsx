import { createRoot } from "react-dom/client";
import ChatWidget from "./ChatWidget.jsx";

const container = document.createElement("div");
container.id = "leetmentor-root";
document.body.appendChild(container);

const root = createRoot(container);
root.render(<ChatWidget />);