import axios from "axios";

const api = axios.create({
  baseURL: "https://api.linqapp.com/api/partner/v3",
  headers: {
    Authorization: `Bearer ${process.env.LINQ_API_TOKEN}`,
    "Content-Type": "application/json",
    Accept: "application/json",
  },
});

export async function sendMessageToChat(chatId: string, text: string) {
  const response = await api.post(`/chats/${chatId}/messages`, {
    message: {
      parts: [{ type: "text", value: text }],
    },
  });

  return response.data;
}