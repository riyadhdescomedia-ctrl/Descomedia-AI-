
import { GoogleGenAI, Modality, GenerateContentResponse } from "@google/genai";

// Helper to convert a File object to a base64 string and extract mime type
export const fileToBase64 = (file: File): Promise<{ mimeType: string; data: string }> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result as string;
      const [header, data] = result.split(',');
      if (!header || !data) {
        reject(new Error("Invalid file format. Could not read base64 data."));
        return;
      }
      const mimeType = header.match(/:(.*?);/)?.[1] || 'application/octet-stream';
      resolve({ mimeType, data });
    };
    reader.onerror = (error) => reject(error);
    reader.readAsDataURL(file);
  });
};

// Function to call the Gemini API for image editing
export const editImage = async (
  base64ImageData: string,
  mimeType: string,
  prompt: string,
  promptImage: { mimeType: string; data: string } | null,
  maskBase64: string | null = null
): Promise<string> => {
  if (!process.env.API_KEY) {
    throw new Error("API_KEY environment variable is not set.");
  }
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

  const parts: any[] = [];

  // A text prompt is essential for the model to know what to do.
  // The prompt should come first to provide context for the images.
  if (prompt) {
    parts.push({
      text: prompt,
    });
  } else {
    // This case is handled in App.tsx, but as a safeguard:
    throw new Error("A text prompt is required for image editing.");
  }

  // The primary image to be edited follows the prompt.
  parts.push({
    inlineData: {
      data: base64ImageData,
      mimeType: mimeType,
    },
  });

  // The mask, if provided, applies to the primary image.
  if (maskBase64) {
    parts.push({
      inlineData: {
        mimeType: 'image/png',
        data: maskBase64,
      },
    });
  }
  
  // A prompt image can be added as additional context or style reference.
  if (promptImage) {
    parts.push({
      inlineData: {
        data: promptImage.data,
        mimeType: promptImage.mimeType,
      },
    });
  }


  try {
    const response: GenerateContentResponse = await ai.models.generateContent({
      model: 'gemini-2.5-flash-image',
      contents: {
        parts: parts,
      },
      config: {
        responseModalities: [Modality.IMAGE],
      },
    });

    const imagePart = response.candidates?.[0]?.content?.parts?.find(
      p => p.inlineData && p.inlineData.mimeType.startsWith('image/')
    );

    if (imagePart?.inlineData) {
      const { mimeType, data } = imagePart.inlineData;
      return `data:${mimeType};base64,${data}`;
    }
    
    console.error("Gemini API did not return an image. Full response:", JSON.stringify(response, null, 2));

    if (response.text) {
      throw new Error(`Model returned a text response instead of an image: "${response.text}"`);
    }

    const finishReason = response.candidates?.[0]?.finishReason;
    if (finishReason && finishReason !== 'STOP') {
        const safetyRatings = response.candidates?.[0]?.safetyRatings;
        let safetyMessage = '';
        if (safetyRatings && safetyRatings.length > 0) {
            safetyMessage = ` Safety issues detected: ${safetyRatings.map(r => `${r.category} was ${r.probability}`).join(', ')}.`;
        }
        throw new Error(`Image generation failed. Reason: ${finishReason}.${safetyMessage}`);
    }

    throw new Error("No image data was found in the API response.");

  } catch (error) {
    console.error("Error editing image with Gemini:", error);
    if (error instanceof Error) {
        // Rethrow with a more user-friendly message
        throw new Error(`Failed to edit image. ${error.message}`);
    }
    throw new Error("An unknown error occurred while contacting the Gemini API.");
  }
};
