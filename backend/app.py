
from flask import Flask, jsonify, request
from flask_cors import CORS
import sqlite3

app = Flask(__name__)
CORS(app)

DATABASE = "marauderlife.db"


def get_db():
    connection = sqlite3.connect(DATABASE)
    connection.row_factory = sqlite3.Row
    return connection


def initialize_database():
    connection = get_db()

    connection.executescript("""
        CREATE TABLE IF NOT EXISTS menu_items (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            description TEXT,
            meal TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS ratings (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            item_id INTEGER NOT NULL,
            rating INTEGER NOT NULL CHECK(rating BETWEEN 1 AND 5)
        );

        CREATE TABLE IF NOT EXISTS reviews (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            item_id INTEGER NOT NULL,
            review_text TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS services (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            status TEXT NOT NULL,
            hours TEXT
        );

        CREATE TABLE IF NOT EXISTS followed_services (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            student_id INTEGER NOT NULL,
            service_id INTEGER NOT NULL,
            UNIQUE(student_id, service_id)
        );
    """)

    count = connection.execute(
        "SELECT COUNT(*) FROM menu_items"
    ).fetchone()[0]

    if count == 0:
        items = [
            ("Pancakes", "Pancakes with syrup", "Breakfast"),
            ("Scrambled Eggs", "Eggs and toast", "Breakfast"),
            ("Breakfast Sausage", "Seasoned sausage links", "Breakfast"),
            ("Grilled Chicken Sandwich", "Chicken sandwich with lettuce", "Lunch"),
            ("Cheeseburger", "Beef burger with cheese", "Lunch"),
            ("French Fries", "Crispy seasoned fries", "Lunch"),
            ("Baked Chicken", "Oven-baked chicken", "Dinner"),
            ("Mac and Cheese", "Creamy macaroni and cheese", "Dinner"),
            ("Green Beans", "Seasoned green beans", "Dinner")
        ]

        connection.executemany(
            "INSERT INTO menu_items (name, description, meal) VALUES (?, ?, ?)",
            items
        )

    count = connection.execute(
        "SELECT COUNT(*) FROM services"
    ).fetchone()[0]

    if count == 0:
        services = [
            ("Campus Gym", "Open", "8 AM - 9 PM"),
            ("Campus Market", "Closed", "9 AM - 6 PM"),
            ("Cafeteria", "Open", "7 AM - 8 PM")
        ]

        connection.executemany(
            "INSERT INTO services (name, status, hours) VALUES (?, ?, ?)",
            services
        )

    connection.commit()
    connection.close()


@app.route("/")
def home():
    return jsonify({"message": "Marauder Life API is running!"})


@app.route("/menu/<meal>")
def get_menu(meal):
    connection = get_db()
    items = connection.execute(
        "SELECT * FROM menu_items WHERE meal = ?",
        (meal.capitalize(),)
    ).fetchall()
    connection.close()

    return jsonify([dict(item) for item in items])


@app.route("/services")
def get_services():
    connection = get_db()
    services = connection.execute(
        "SELECT * FROM services"
    ).fetchall()
    connection.close()

    return jsonify([dict(service) for service in services])


@app.route("/ratings", methods=["POST"])
def add_rating():
    data = request.get_json(silent=True) or {}
    item_id = data.get("item_id")
    rating = data.get("rating")

    if not isinstance(item_id, int) or isinstance(item_id, bool):
        return jsonify({"error": "A valid item_id is required"}), 400

    if not isinstance(rating, int) or isinstance(rating, bool) or not 1 <= rating <= 5:
        return jsonify({"error": "Rating must be between 1 and 5"}), 400

    connection = get_db()
    item = connection.execute(
        "SELECT id FROM menu_items WHERE id = ?", (item_id,)
    ).fetchone()

    if item is None:
        connection.close()
        return jsonify({"error": "Menu item not found"}), 404

    connection.execute(
        "INSERT INTO ratings (item_id, rating) VALUES (?, ?)",
        (item_id, rating)
    )
    connection.commit()
    connection.close()

    return jsonify({"message": "Rating saved successfully!"}), 201


@app.route("/reviews", methods=["POST"])
def add_review():
    data = request.get_json(silent=True) or {}
    item_id = data.get("item_id")
    review_text = data.get("review_text", "").strip()

    if not isinstance(item_id, int) or isinstance(item_id, bool):
        return jsonify({"error": "A valid item_id is required"}), 400

    if not review_text:
        return jsonify({"error": "Review cannot be empty"}), 400

    connection = get_db()
    item = connection.execute(
        "SELECT id FROM menu_items WHERE id = ?", (item_id,)
    ).fetchone()

    if item is None:
        connection.close()
        return jsonify({"error": "Menu item not found"}), 404

    connection.execute(
        "INSERT INTO reviews (item_id, review_text) VALUES (?, ?)",
        (item_id, review_text)
    )
    connection.commit()
    connection.close()

    return jsonify({"message": "Review saved successfully!"}), 201


@app.route("/reviews/<int:item_id>")
def get_reviews(item_id):
    connection = get_db()
    reviews = connection.execute(
        "SELECT * FROM reviews WHERE item_id = ? ORDER BY id DESC",
        (item_id,)
    ).fetchall()
    connection.close()

    return jsonify([dict(review) for review in reviews])


@app.route("/stats/<int:item_id>")
def get_stats(item_id):
    connection = get_db()
    stats = connection.execute("""
        SELECT
            COUNT(*) AS total_ratings,
            ROUND(AVG(rating), 2) AS average_rating,
            ROUND(
                100.0 * SUM(CASE WHEN rating >= 4 THEN 1 ELSE 0 END)
                / NULLIF(COUNT(*), 0), 1
            ) AS recommendation_percentage
        FROM ratings
        WHERE item_id = ?
    """, (item_id,)).fetchone()
    connection.close()

    return jsonify({
        "item_id": item_id,
        "total_ratings": stats["total_ratings"],
        "average_rating": stats["average_rating"] or 0,
        "recommendation_percentage": stats["recommendation_percentage"] or 0
    })


@app.route("/services/<int:service_id>", methods=["PATCH"])
def update_service(service_id):
    data = request.get_json(silent=True) or {}
    status = data.get("status")

    if status not in ("Open", "Closed"):
        return jsonify({"error": "Status must be Open or Closed"}), 400

    connection = get_db()
    result = connection.execute(
        "UPDATE services SET status = ? WHERE id = ?",
        (status, service_id)
    )
    connection.commit()
    connection.close()

    if result.rowcount == 0:
        return jsonify({"error": "Service not found"}), 404

    return jsonify({"message": "Service status updated successfully!"})


@app.route("/follow", methods=["POST"])
def follow_service():
    data = request.get_json(silent=True) or {}
    student_id = data.get("student_id")
    service_id = data.get("service_id")

    if not isinstance(student_id, int) or isinstance(student_id, bool) or not isinstance(service_id, int) or isinstance(service_id, bool):
        return jsonify({"error": "Valid student_id and service_id are required"}), 400

    connection = get_db()
    service = connection.execute(
        "SELECT id FROM services WHERE id = ?", (service_id,)
    ).fetchone()

    if service is None:
        connection.close()
        return jsonify({"error": "Service not found"}), 404

    connection.execute(
        "INSERT OR IGNORE INTO followed_services (student_id, service_id) VALUES (?, ?)",
        (student_id, service_id)
    )
    connection.commit()
    connection.close()

    return jsonify({"message": "Service followed successfully!"})


@app.route("/follow", methods=["DELETE"])
def unfollow_service():
    data = request.get_json(silent=True) or {}
    student_id = data.get("student_id")
    service_id = data.get("service_id")

    if not isinstance(student_id, int) or isinstance(student_id, bool) or not isinstance(service_id, int) or isinstance(service_id, bool):
        return jsonify({"error": "Valid student_id and service_id are required"}), 400

    connection = get_db()
    connection.execute(
        "DELETE FROM followed_services WHERE student_id = ? AND service_id = ?",
        (student_id, service_id)
    )
    connection.commit()
    connection.close()

    return jsonify({"message": "Service unfollowed successfully!"})


@app.route("/follow/<int:student_id>", methods=["GET"])
def get_followed_services(student_id):
    connection = get_db()

    followed = connection.execute(
        "SELECT service_id FROM followed_services WHERE student_id = ?",
        (student_id,)
    ).fetchall()

    connection.close()

    return jsonify([dict(item) for item in followed])

if __name__ == "__main__":
    initialize_database()
    app.run(host="0.0.0.0", port=5001, debug=True)
