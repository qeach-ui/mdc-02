<?php

// 01.06 таблица заявок участников: заявка привязана к мероприятию, номинации и участнику, черновик ответов хранится в JSON

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('applications', function (Blueprint $table) {
            $table->id();
            $table->foreignId('event_id')->constrained('events')->cascadeOnDelete();
            $table->foreignId('nomination_id')->constrained('nominations')->cascadeOnDelete();
            $table->foreignId('user_id')->constrained('users')->cascadeOnDelete();
            $table->string('status', 30)->default('Черновик');
            $table->json('draft_answers')->nullable();
            $table->timestamps();

            // 01.06 один участник может иметь только одну заявку в конкретной номинации мероприятия
            $table->unique(['event_id', 'nomination_id', 'user_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('applications');
    }
};
