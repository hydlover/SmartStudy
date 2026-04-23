// Clear existing data (use cautiously if database has other data!)
// MATCH (n) DETACH DELETE n;

// --- 1. Create Subjects ---
MERGE (math:Subject {name: 'Mathematics'})
MERGE (cs:Subject {name: 'Computer Science'})
MERGE (phy:Subject {name: 'Physics'});

// --- 2. Create Topics for Mathematics ---
MATCH (math:Subject {name: 'Mathematics'})
MERGE (algebra:Topic {name: 'Algebra', completed: true})
MERGE (calc1:Topic {name: 'Calculus I', completed: false})
MERGE (calc2:Topic {name: 'Calculus II', completed: false})
MERGE (math)-[:HAS_TOPIC]->(algebra)
MERGE (math)-[:HAS_TOPIC]->(calc1)
MERGE (math)-[:HAS_TOPIC]->(calc2);

// --- 3. Create Topics for Computer Science ---
MATCH (cs:Subject {name: 'Computer Science'})
MERGE (introCS:Topic {name: 'Intro to Programming', completed: true})
MERGE (ds:Topic {name: 'Data Structures', completed: false})
MERGE (algo:Topic {name: 'Algorithms', completed: false})
MERGE (cs)-[:HAS_TOPIC]->(introCS)
MERGE (cs)-[:HAS_TOPIC]->(ds)
MERGE (cs)-[:HAS_TOPIC]->(algo);

// --- 4. Create Topics for Physics ---
MATCH (phy:Subject {name: 'Physics'})
MERGE (mechanics:Topic {name: 'Classical Mechanics', completed: false})
MERGE (em:Topic {name: 'Electromagnetism', completed: false})
MERGE (phy)-[:HAS_TOPIC]->(mechanics)
MERGE (phy)-[:HAS_TOPIC]->(em);

// --- 5. Connect Prerequisites ---
// Mathematics Prerequisites
MATCH (algebra:Topic {name: 'Algebra'})
MATCH (calc1:Topic {name: 'Calculus I'})
MATCH (calc2:Topic {name: 'Calculus II'})
MERGE (calc1)-[:PREREQUISITE]->(algebra)
MERGE (calc2)-[:PREREQUISITE]->(calc1);

// Computer Science Prerequisites
MATCH (introCS:Topic {name: 'Intro to Programming'})
MATCH (ds:Topic {name: 'Data Structures'})
MATCH (algo:Topic {name: 'Algorithms'})
MERGE (ds)-[:PREREQUISITE]->(introCS)
MERGE (algo)-[:PREREQUISITE]->(ds);

// Physics Prerequisites (Requires Math concepts too)
MATCH (calc1:Topic {name: 'Calculus I'})
MATCH (calc2:Topic {name: 'Calculus II'})
MATCH (mechanics:Topic {name: 'Classical Mechanics'})
MATCH (em:Topic {name: 'Electromagnetism'})
MERGE (mechanics)-[:PREREQUISITE]->(calc1)
MERGE (em)-[:PREREQUISITE]->(mechanics)
MERGE (em)-[:PREREQUISITE]->(calc2);
