import { createRoot } from "react-dom/client";
import ChatWidget from "./ChatWidget.jsx";

// create an empty container and inject it into the LeetCode page
const container = document.createElement("div");
container.id = "leetmentor-root";
document.body.appendChild(container);

// hand that container over to React — everything inside is React-managed from here
const root = createRoot(container);
root.render(<ChatWidget />);