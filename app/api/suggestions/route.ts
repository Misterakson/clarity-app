import OpenAI from "openai"
import { NextResponse } from "next/server"

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
})

export async function POST(request: Request) {
  try {
    const { situation } = await request.json()

    if (!situation) {
      return NextResponse.json(
        { error: "Situation is required" },
        { status: 400 }
      )
    }

    const completion = await openai.chat.completions.create({
      model: "gpt-4.1-mini",
      messages: [
        {
          role: "system",
          content: `You are generating fear suggestions for an anxiety relief app. 
Given a user's situation, generate 4-5 short fear statements that they might be feeling.
Each statement should be a common catastrophic thought related to their situation.
Keep each statement under 50 characters.
Return ONLY a JSON array of strings, nothing else.

IMPORTANT: Always respond in the SAME LANGUAGE that the user writes in. If the user writes in Russian, generate Russian suggestions. If they write in Spanish, generate Spanish suggestions. Match their language exactly.

Example (English): ["I might lose my job", "They will think I'm incompetent", "I'll never recover from this"]
Example (Russian): ["Меня могут уволить", "Они подумают, что я некомпетентен", "Я никогда не справлюсь"]`,
        },
        {
          role: "user",
          content: `Situation: ${situation}`,
        },
      ],
      temperature: 0.7,
      max_tokens: 300,
    })

    const content = completion.choices[0].message.content || "[]"
    
    // Parse the JSON array from the response
    let suggestions: string[]
    try {
      suggestions = JSON.parse(content)
    } catch {
      // Fallback suggestions if parsing fails
      suggestions = [
        "Something bad will happen",
        "I won't be able to handle it",
        "Things will get worse",
        "I'll fail at this",
      ]
    }

    return NextResponse.json({ suggestions })
  } catch (error) {
    console.error("Error generating suggestions:", error)
    return NextResponse.json(
      { error: "Failed to generate suggestions" },
      { status: 500 }
    )
  }
}
