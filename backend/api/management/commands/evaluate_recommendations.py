"""Compare retrieval against later positive MovieLens interactions."""
import csv
import gzip
import io
import json
import math
import pickle
import statistics
import time
from collections import defaultdict
from itertools import combinations, islice
from pathlib import Path
from zipfile import ZipFile

import numpy as np
from django.conf import settings
from django.core.management.base import BaseCommand, CommandError

from api.catalog import local_catalog
from api.recommendation import index


def load_ratings(path, allowed):
    with ZipFile(path) as archive:
        def rows(name):
            with archive.open(f"ml-latest-small/{name}") as source:
                yield from csv.DictReader(io.TextIOWrapper(source, encoding="utf-8"))

        linked = {r["movieId"]: int(r["tmdbId"]) for r in rows("links.csv") if r["tmdbId"]}
        interactions = defaultdict(list)
        for row in rows("ratings.csv"):
            movie = linked.get(row["movieId"])
            if movie in allowed:
                interactions[row["userId"]].append((int(row["timestamp"]), movie, float(row["rating"])))
    return interactions.values()


def genre_diversity(ids, catalog):
    genres = [set(catalog[i]["genres"]) for i in ids]
    return statistics.mean(
        1 - len(left & right) / max(1, len(left | right)) for left, right in combinations(genres, 2)
    ) if len(genres) > 1 else 0.0


def evaluate(queries, candidates, get_scores, catalog, k, memory, name):
    samples, retrieved = [], set()
    for seed, seen, relevant in queries:
        tick = time.perf_counter()
        scores = get_scores(seed)
        order = np.argsort(-scores, kind="stable")
        chosen = list(islice((int(candidates[j]) for j in order if candidates[j] not in seen), k))
        elapsed = (time.perf_counter() - tick) * 1000
        hits = [i in relevant for i in chosen]
        discount = lambda i: 1 / math.log2(i + 2)
        dcg = sum(discount(i) for i, hit in enumerate(hits) if hit)
        ideal = sum(discount(i) for i in range(min(k, len(relevant))))
        samples.append((sum(hits) / k, sum(hits) / len(relevant), dcg / ideal,
                        genre_diversity(chosen, catalog), elapsed))
        retrieved.update(chosen)
    precision, recall, ndcg, diversity, latencies = zip(*samples)
    return {"name": name, "precision": round(statistics.mean(precision), 5),
            "recall": round(statistics.mean(recall), 5), "ndcg": round(statistics.mean(ndcg), 5),
            "coverage": round(len(retrieved) / len(candidates), 5),
            "genre_diversity": round(statistics.mean(diversity), 5),
            "median_ms": round(statistics.median(latencies), 3),
            "p95_ms": round(statistics.quantiles(latencies, n=20)[18], 3),
            "index_mib": round(memory / 1024 ** 2, 3)}


class Command(BaseCommand):
    help = "Benchmark the original CountVectorizer matrix and V2 TF-IDF against MovieLens latest-small."

    def add_arguments(self, parser):
        parser.add_argument("movielens_zip", type=Path)
        parser.add_argument("--output", type=Path)

    def handle(self, *args, **options):
        dataset = options["movielens_zip"]
        if not dataset.is_file():
            raise CommandError("Supply the locally downloaded MovieLens latest-small ZIP.")
        with (settings.BASE_DIR / "movies_dict.pkl").open("rb") as stream:
            baseline_movies = pickle.load(stream)
        with gzip.open(settings.BASE_DIR / "similarity.pkl.gz", "rb") as stream:
            baseline = pickle.load(stream)
        _, positions, vectors, _, _ = index()
        # Baseline files are the repository's existing trained artifacts. No third-party pickle is needed.
        baseline_pos = {}
        for position, movie in enumerate(baseline_movies["movie_id"].values()):
            baseline_pos.setdefault(int(movie), position)
        candidates = np.array(sorted(positions.keys() & baseline_pos.keys()))
        candidate_set = set(candidates)
        baseline_index = np.array([baseline_pos[i] for i in candidates])
        sparse_index = np.array([positions[i] for i in candidates])
        queries = []
        for user_index, history in enumerate(load_ratings(dataset, candidate_set)):
            if user_index % 3 == 0:
                continue  # This fold was used to select metadata weights.
            history.sort()
            if len(history) < 10:
                continue
            split = int(len(history) * .8)
            known, heldout = history[:split], history[split:]
            seed = next((movie for _, movie, rating in reversed(known) if rating >= 4), None)
            relevant = {movie for _, movie, rating in heldout if rating >= 4}
            if seed and relevant:
                queries.append((seed, {movie for _, movie, _ in known}, relevant))
        if len(queries) < 10:
            raise CommandError("Insufficient overlapping MovieLens users to evaluate.")
        catalog = local_catalog()
        k = 10
        models = [
            evaluate(queries, candidates, lambda movie: baseline[baseline_pos[movie], baseline_index],
                     catalog, k, baseline.nbytes, "CountVectorizer baseline"),
            evaluate(queries, candidates, lambda movie: (vectors @ vectors[positions[movie]].T).toarray().ravel()[sparse_index],
                     catalog, k, vectors.data.nbytes + vectors.indices.nbytes + vectors.indptr.nbytes,
                     "Weighted sparse TF-IDF"),
        ]
        result = {"dataset": "MovieLens latest-small", "users": len(queries), "candidate_movies": len(candidates),
                  "k": k, "catalog_movies": len(catalog), "validation_split": "every third eligible linked user", "models": models}
        encoded = json.dumps(result, indent=2) + "\n"
        if options["output"]:
            options["output"].write_text(encoded, encoding="utf-8")
        self.stdout.write(encoded)
