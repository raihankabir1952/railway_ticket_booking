
import "dotenv/config";
import { getGeminiClient } from "../config/gemini.ts";

const testGemini = async () => {
  try {
    console.log("Sending request to Gemini...");

    const response = await getGeminiClient().models.generateContent({
      model: "gemini-3.5-flash-lite",
      contents: "Reply with exactly: Gemini connection successful.",
    });

    console.log("Gemini Response:", response.text);
  } catch (error) {
    console.error("Gemini API Error:", error);
  }
};

testGemini();
