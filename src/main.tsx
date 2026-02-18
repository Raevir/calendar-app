import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import { ToastProvider } from "./contexts/ToastContext";
import { FilterProvider } from "./contexts/FilterContext";
import { DataProvider } from "./contexts/DataContext";

ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
  <React.StrictMode>
    <DataProvider>
      <FilterProvider>
        <ToastProvider>
          <App />
        </ToastProvider>
      </FilterProvider>
    </DataProvider>
  </React.StrictMode>,
);
