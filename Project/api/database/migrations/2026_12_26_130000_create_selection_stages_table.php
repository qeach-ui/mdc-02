<?php

// 01.07 таблица этапов отбора: этап привязан к мероприятию, хранит порядок, сроки, условия и разрешенные статусы заявок

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('selection_stages', function (Blueprint $table) {
            $table->id();
            $table->foreignId('event_id')->constrained('events')->cascadeOnDelete();
            $table->string('title');
            $table->unsignedInteger('sort_order');
            $table->date('starts_at');
            $table->date('ends_at');
            $table->text('description');
            $table->json('allowed_statuses');
            $table->timestamps();

            // 01.07 порядок этапа уникален внутри одного мероприятия
            $table->unique(['event_id', 'sort_order']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('selection_stages');
    }
};
