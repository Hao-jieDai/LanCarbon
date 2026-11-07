import { createRoot } from "react-dom/client";
import { TabletApp } from "./App";
import "./tablet.css";
import { installWritingKeyboard } from "./writingKeyboard";
installWritingKeyboard();
createRoot(document.getElementById("root")!).render(<TabletApp/>);
