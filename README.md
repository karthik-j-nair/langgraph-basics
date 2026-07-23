# LangGraph Basics (Notes)


---

# What is LangGraph?

LangGraph is a framework used to build **AI workflows** where multiple LLMs, tools, or agents work together.

Instead of writing everything in one function, we divide the work into **nodes** and connect them using a **graph**.

Think of it like a flowchart.

```
START
   │
   ▼
Node A
   │
   ▼
Node B
   │
   ▼
 END
```

Each node performs one task and passes its output to the next node through a shared **state**.

---

# Core Concepts

## 1. State

State is a shared object that stores all the information used by the graph.

Every node can:

- Read from the state
- Update the state
- Pass the updated state to the next node

Example state:

```ts
{
    messages: [],
    solution_1: "",
    solution_2: "",
    judge_recommendation: {}
}
```

Think of it as a common notebook that every node can read and write.

---

## 2. StateSchema

`StateSchema` defines the structure of the state.

It tells LangGraph:

- What fields exist
- What type each field should have
- Default values
- How updates should be handled

Example:

```
State
│
├── messages
├── solution_1
├── solution_2
└── judge_recommendation
```

---

## 3. MessagesValue

`MessagesValue` is a special state value made for storing chat messages.

It automatically keeps the conversation history.

Instead of replacing previous messages, it appends new ones.

Example:

Initially

```
messages = []
```

User sends

```
Hello
```

State becomes

```
messages = [
    HumanMessage("Hello")
]
```

---

# What is ReducedValue?

This is one of the most important concepts in LangGraph.

A `ReducedValue` tells LangGraph **how a state value should be updated when a node returns a new value.**

It has two parts:

- Default value
- Reducer function

Example:

```ts
new ReducedValue(defaultValue, {
    reducer: (current, next) => {
        ...
    }
})
```

where

- `current` = existing value in the state
- `next` = new value returned by the node

The reducer decides the final value.

---

## Why is it needed?

Imagine two nodes update the same field.

```
Node A

solution = "Answer A"
```

```
Node B

solution = "Answer B"
```

Which one should LangGraph keep?

Without a reducer, it doesn't know.

The reducer tells LangGraph exactly what to do.

---

## In this project

For both solutions we use

```ts
reducer: (current, next) => next
```

Meaning:

Always replace the old value with the new one.

Example

Initial

```
solution_1 = ""
```

Node returns

```
solution_1 = "Use Binary Search"
```

Reducer

```
current = ""
next = "Use Binary Search"

return next
```

Final value

```
solution_1 = "Use Binary Search"
```

If another node later returns

```
solution_1 = "Use Dynamic Programming"
```

Reducer runs again

```
current = "Use Binary Search"
next = "Use Dynamic Programming"

return next
```

Final state

```
solution_1 = "Use Dynamic Programming"
```

So the previous value is replaced.

---

## Other reducer examples

### Append arrays

```ts
(current, next) => [...current, ...next]
```

Result

```
["A"]

+

["B"]

=

["A", "B"]
```

---

### Sum numbers

```ts
(current, next) => current + next
```

```
5 + 3 = 8
```

---

### Merge objects

```ts
(current, next) => ({
    ...current,
    ...next
})
```

Useful when multiple nodes update different properties of the same object.

---

# GraphNode

A GraphNode is simply a function that performs one task.

It

- Reads the state
- Performs some work
- Returns updated values

General structure

```ts
async (state) => {
    // Read state

    // Do some work

    return {
        // Updated values
    }
}
```

Each node should focus on one responsibility.

---

# Solution Node

Purpose:

Generate two independent solutions for the same question.

Workflow

```
User Question
      │
      ▼
Solution Node
      │
      ├────────► Mistral
      │
      └────────► Cohere
```

Both models run simultaneously using

```
Promise.all()
```

which makes execution faster.

Returned values

```
solution_1
solution_2
```

are automatically stored in the shared state.

---

# Judge Node

Purpose:

Compare both generated solutions.

Workflow

```
State

│

├── solution_1

├── solution_2

└── user question

        │

        ▼

Gemini Judge
```

The judge receives

- Original question
- Solution 1
- Solution 2

It returns structured scores like

```
{
    solution_1_score: 8,
    solution_2_score: 9
}
```

These scores are stored in

```
judge_recommendation
```

---

# providerStrategy()

Normally LLMs return plain text.

Example

```
Solution 1 : 8

Solution 2 : 9
```

Parsing text is difficult.

Using `providerStrategy()` with a Zod schema forces the model to return structured JSON.

Example

```ts
{
    solution_1_score: 8,
    solution_2_score: 9
}
```

This makes the output predictable and type-safe.

---

# StateGraph

`StateGraph` connects all nodes together.

Our graph looks like this:

```
          START
             │
             ▼
      Solution Node
             │
             ▼
        Judge Node
             │
             ▼
            END
```

Execution order is controlled using edges.

```
START
   │
   ▼
Solution

Solution
   │
   ▼
Judge

Judge
   │
   ▼
END
```

Finally,

```
compile()
```

builds the executable graph.

---

# graph.invoke()

`graph.invoke()` starts the graph.

Input

```
User Message
```

↓

State is created

↓

START

↓

Solution Node

↓

Judge Node

↓

END

↓

Final State

---

# Complete Flow

```
User

│

▼

graph.invoke()

│

▼

Create State

│

▼

START

│

▼

Solution Node

│

├────────► Mistral

└────────► Cohere

│

▼

State Updated

│

▼

Judge Node

│

▼

Gemini compares both answers

│

▼

Judge scores saved

│

▼

END

│

▼

Final State Returned
```

---

# Important Points to Remember

- State is shared between all nodes.
- Every node can read and update the state.
- Nodes communicate only through the state.
- `ReducedValue` decides how state updates are merged.
- `current` = existing state value.
- `next` = new value returned by a node.
- `return next` means replace the old value.
- `MessagesValue` automatically maintains chat history.
- `Promise.all()` runs multiple LLM calls in parallel.
- `providerStrategy()` + Zod ensures structured outputs.
- `compile()` converts the graph definition into an executable workflow.
- `graph.invoke()` starts the workflow from `START` to `END`.

---

# Easy Way to Remember

```
State
   │
   ▼
Node 1 (Generate Answers)
   │
   ▼
State Updated
   │
   ▼
Node 2 (Judge Answers)
   │
   ▼
State Updated
   │
   ▼
Final Result
```

Think of LangGraph as a **pipeline** where every node reads from the shared state, performs one job, updates the state, and passes it to the next node.