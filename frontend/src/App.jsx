import {
  createBrowserRouter,
  createRoutesFromElements,
  Navigate,
  Route,
  RouterProvider,
} from "react-router-dom";
import { List } from "./pages/List";
import { Create } from "./pages/Create";
import { Edit } from "./pages/Edit";

const router = createBrowserRouter(
  createRoutesFromElements(
    <>
      <Route path="/" element={<List />} />
      <Route path="/create" element={<Create />} />
      <Route path="/:id/edit" element={<Edit />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </>
  )
);

export function App() {
  return <RouterProvider router={router} />;
}
