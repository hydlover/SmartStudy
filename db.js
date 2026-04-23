// ==========================================
// NEO4J DATABASE CONNECTION MODULE
// ==========================================
const URI = "neo4j+s://632c9a9c.databases.neo4j.io";
const USER = "632c9a9c";
const PASSWORD = "Pm4Su1GIp4T4MOwIVXCS1jdHvL4BR7c2cLdZlkyEYkY";

let driver;

async function initDB() {
    if (!driver) {
        driver = window.neo4j.driver(URI, window.neo4j.auth.basic(USER, PASSWORD));
    }
}

async function runCypher(query, params = {}) {
    await initDB();
    const session = driver.session();
    try {
        const result = await session.run(query, params);
        return result;
    } catch (err) {
        console.error("Neo4j Query Error:\n", query, "\n", err);
        throw err;
    } finally {
        await session.close();
    }
}

// 1. ADD SUBJECT
export async function createSubject(name) {
    const query = `
        MERGE (s:Subject {name: $name})
        RETURN s
    `;
    await runCypher(query, { name });
}

// 2. ADD TOPIC
export async function createTopic(subjectName, topicName, prerequisiteName = null) {
    // Basic topic creation and linkage to subject
    let query = `
        MATCH (s:Subject {name: $subjectName})
        MERGE (t:Topic {name: $topicName})
        ON CREATE SET t.completed = false
        MERGE (s)-[:HAS_TOPIC]->(t)
    `;
    await runCypher(query, { subjectName, topicName });

    // Link prerequisite if provided
    if (prerequisiteName) {
        const preqQuery = `
            MATCH (t1:Topic {name: $topicName})
            MATCH (t2:Topic {name: $prerequisiteName})
            MERGE (t1)-[:PREREQUISITE]->(t2)
        `;
        await runCypher(preqQuery, { topicName, prerequisiteName });
    }
}

// 3. MARK COMPLETED
export async function markCompleted(topicName) {
    const query = `
        MATCH (t:Topic {name: $topicName})
        SET t.completed = true
        RETURN t
    `;
    await runCypher(query, { topicName });
}

// 4. GET ALL DATA
export async function getAllData() {
    const query = `
        MATCH (s:Subject)
        OPTIONAL MATCH (s)-[:HAS_TOPIC]->(t:Topic)
        OPTIONAL MATCH (t)-[:PREREQUISITE]->(pre:Topic)
        RETURN s.name AS subject, 
               t.name AS topic, 
               t.completed AS completed,
               collect(pre.name) AS prerequisites
    `;
    const result = await runCypher(query);

    const data = {};
    result.records.forEach(record => {
        const subject = record.get('subject');
        const topic = record.get('topic');
        const completed = record.get('completed');
        const prerequisites = record.get('prerequisites');

        if (!data[subject]) {
            data[subject] = [];
        }

        if (topic) {
            // Remove nulls if no prerequisites
            const validPreReqs = prerequisites.filter(p => p !== null);
            data[subject].push({
                name: topic,
                completed: completed || false,
                prerequisites: validPreReqs
            });
        }
    });

    // De-duplicate topics per subject (due to OPTIONAL MATCH collect)
    for (const key in data) {
        const uniqueTopics = [];
        const seen = new Set();
        for (const t of data[key]) {
            if (!seen.has(t.name)) {
                seen.add(t.name);
                uniqueTopics.push(t);
            }
        }
        data[key] = uniqueTopics;
    }

    return data;
}

// 5. GET NEXT RECOMMENDED TOPIC
export async function getNextRecommendedTopic() {
    // Recommends an incomplete topic where either it has no prerequisites,
    // or ALL its prerequisites are completed.
    const query = `
        MATCH (t:Topic {completed: false})
        OPTIONAL MATCH (t)-[:PREREQUISITE]->(p:Topic)
        WITH t, collect(p.completed) AS preReqStatus
        // check if list is all trues (or empty mapping to null but we check size)
        WHERE all(x IN preReqStatus WHERE x = true) OR size([x IN preReqStatus WHERE x IS NOT NULL]) = 0
        RETURN t.name AS nextTopic
        LIMIT 1
    `;
    const result = await runCypher(query);
    if (result.records.length > 0) {
        return result.records[0].get('nextTopic');
    }
    return null;
}
