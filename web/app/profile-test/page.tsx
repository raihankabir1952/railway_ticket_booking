
"use client";

import { useState } from "react";
import { authClient } from "@/lib/auth-client";

export default function ProfileTestPage() {
  const [address, setAddress] = useState("");
  const [city, setCity] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  const handleUpdate = async () => {
    setLoading(true);
    setMessage("");

    try {
      const { error } = await authClient.updateUser({
        address,
        city,
      });

      if (error) {
        setMessage(error.message || "Could not update profile.");
        return;
      }

      setMessage("Profile updated successfully!");
    } catch (error) {
      setMessage("Something went wrong.");
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-md space-y-5 p-6">
      <h1 className="text-2xl font-bold">
        Update Profile
      </h1>

      <div>
        <label className="mb-2 block">Address</label>
        <input
          value={address}
          onChange={(e) => setAddress(e.target.value)}
          placeholder="Enter your address"
          className="w-full rounded-md border p-3"
        />
      </div>

      <div>
        <label className="mb-2 block">City</label>
        <input
          value={city}
          onChange={(e) => setCity(e.target.value)}
          placeholder="Enter your city"
          className="w-full rounded-md border p-3"
        />
      </div>

      <button
        onClick={handleUpdate}
        disabled={loading || !address.trim() || !city.trim()}
        className="rounded-md bg-[#142B45] px-5 py-3 text-white disabled:opacity-50"
      >
        {loading ? "Updating..." : "Update Profile"}
      </button>

      {message && <p>{message}</p>}
    </div>
  );
}
