import { IoMdClose } from "react-icons/io";
import { useDispatch, useSelector } from "react-redux";
import { UiActions } from "../store/ui-slice";
import { useState } from "react";
import axios from "axios";

// Predefined duration options for the dropdown (in minutes)
const durationOptions = [
  { value: 10, label: "10 minutes" }, // For testing
  { value: 60, label: "1 hour" },
  { value: 720, label: "12 hours" },
  { value: 1440, label: "24 hours" },
];

const AddElectionModal = () => {
  // Redux hooks for dispatching actions and accessing voter token
  const dispatch = useDispatch();
  const { currentVoter } = useSelector((state) => state.vote);
  const token = useSelector((state) => state?.vote?.currentVoter?.token);

  // State for form inputs and UI feedback
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [thumbnail, setThumbnail] = useState(null);
  const [durationMinutes, setDurationMinutes] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  // Close the modal by dispatching the close action
  const closeElectionModalHandler = () => {
    dispatch(UiActions.closeElectionModal());
  };

  // Validate file type for thumbnail
  const handleThumbnailChange = (e) => {
    const file = e.target.files[0];
    const validTypes = ["image/png", "image/jpeg", "image/jpg"];
    if (file && !validTypes.includes(file.type)) {
      setError("Please upload a PNG or JPEG image.");
      setThumbnail(null);
    } else {
      setError("");
      setThumbnail(file);
    }
  };

  // Handle form submission to create a new election
  const createElection = async (e) => {
    e.preventDefault();
    setError(""); // Clear previous errors
    setLoading(true); // Show loading state

    // Validate inputs client-side
    if (!title || !description || !thumbnail || !durationMinutes) {
      setError("Please fill all fields and choose a thumbnail.");
      setLoading(false);
      return;
    }

    try {
      // Create FormData for multipart/form-data request
      const electionData = new FormData();
      electionData.append("title", title);
      electionData.append("description", description);
      electionData.append("thumbnail", thumbnail);
      electionData.append("durationMinutes", durationMinutes);

      // Send POST request to backend
      const response = await axios.post(
        `${process.env.REACT_APP_API_URL}/elections`,
        electionData,
        {
          withCredentials: true,
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "multipart/form-data",
          },
        }
      );

      console.log("Election created:", response.data);
      closeElectionModalHandler();
      window.location.href = `${process.env.REACT_APP_CLIENT_URL}/elections`; // Redirect to elections page
    } catch (err) {
      // Handle specific backend errors (e.g., 422 for validation)
      const errorMessage = err.response?.data?.message || "Failed to create election.";
      if (err.response?.status === 422) {
        if (errorMessage.includes("thumbnail")) {
          setError("Please choose a valid PNG or JPEG thumbnail.");
        } else if (errorMessage.includes("fill all fields")) {
          setError("Please fill all fields.");
        } else {
          setError(errorMessage);
        }
      } else {
        setError("An unexpected error occurred.");
      }
      console.error("Error creating election:", err);
    } finally {
      setLoading(false); // Reset loading state
    }
  };

  return (
    <section className="modal">
      <div className="modal__content">
        <header className="modal__header">
          <h4>Create New Election</h4>
          <button className="modal__close" onClick={closeElectionModalHandler}>
            <IoMdClose />
          </button>
        </header>
        <form onSubmit={createElection} encType="multipart/form-data">
          {error && <p className="error" style={{ color: "red", marginBottom: "1rem" }}>{error}</p>}
          <div>
            <h6>Election Title:</h6>
            <input
              type="text"
              name="title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              disabled={loading}
            />
          </div>
          <div>
            <h6>Election Description:</h6>
            <input
              type="text"
              name="description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              disabled={loading}
            />
          </div>
          <div>
            <h6>Election Thumbnail:</h6>
            <input
              type="file"
              onChange={handleThumbnailChange}
              accept="image/png,image/jpeg,image/jpg"
              disabled={loading}
            />
          </div>
          <div>
            <h6>Election Duration:</h6>
            <select
              name="durationMinutes"
              value={durationMinutes}
              onChange={(e) => setDurationMinutes(e.target.value)}
              disabled={loading}
            >
              <option value="" disabled>Select duration</option>
              {durationOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>
          <button type="submit" className="btn primary" disabled={loading}>
            {loading ? "Creating..." : "Submit"}
          </button>
        </form>
      </div>
    </section>
  );
};

export default AddElectionModal;