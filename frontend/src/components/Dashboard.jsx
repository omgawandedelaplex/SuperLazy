import { useNavigate } from "react-router-dom";
import { useAuth } from "../AuthContext/authContext";
import api from "../api/api";
import Button from "./Button";
import Notecard from "./Notecard";

function Dashboard() {
  return <div className="p-6 ml-10">
    <div>
      <h1 className="font-bold text-2xl">What Do You Want TO Remember</h1>
      <div className="flex gap-1">
      <input type="text" className="w-[90%] min-h-10 border-2 rounded-md border-blue-500 pl-8" placeholder="Paste a YouTube link, article URL, or type a note" />
      <Button className title={"save"}></Button>
      </div>
      <div className="flex flex-wrap gap-3">
        <Notecard/>
      </div>
    </div>
  </div>;
}

export default Dashboard;
